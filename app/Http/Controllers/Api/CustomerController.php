<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CoinTransaction;
use App\Models\Customer;
use App\Models\Product;
use App\Models\Setting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class CustomerController extends Controller
{
    public function index(Request $request)
    {
        return Customer::query()
            ->when($request->filled('q'), function ($q) use ($request) {
                $term = trim($request->q);
                $digits = preg_replace('/\D/', '', $term);
                $id = Customer::idFromCode($term) ?? (preg_match('/^\d{1,5}$/', $term) ? (int) $term : null);
                $q->where(function ($w) use ($term, $digits, $id) {
                    $w->where('name', 'like', '%'.$term.'%');
                    if ($id) {   // customer ID: "HB-C00012", "C12" or "12"
                        $w->orWhere('id', $id);
                    }
                    if ($digits !== '') {   // a name has no digits: don't match every phone
                        $w->orWhere('phone', 'like', '%'.$digits.'%');
                    }
                });
            })
            ->when($request->filled('from'), fn ($q) => $q->whereDate('created_at', '>=', $request->from))
            ->when($request->filled('to'), fn ($q) => $q->whereDate('created_at', '<=', $request->to))
            ->when($request->filled('q') && Customer::idFromCode(trim($request->q)), fn ($q) => $q->orderByRaw('id = ? desc', [Customer::idFromCode(trim($request->q))]))
            ->latest('id')
            ->paginate(25);
    }

    /** Find by phone for the billing and coin counters. 404 = not registered yet. */
    public function lookup(Request $request)
    {
        if ($request->filled('code') && ($id = Customer::idFromCode($request->code))) {
            $customer = Customer::find($id);
        } else {
            $phone = self::normalizePhone($request->phone);
            $customer = $phone ? Customer::where('phone', $phone)->first() : null;
        }

        return $customer ?? response()->json(['message' => 'Customer not registered.'], 404);
    }

    public function show(Customer $customer)
    {
        return [
            'customer' => $customer,
            'transactions' => $customer->transactions()->with('items', 'user:id,name', 'offer:id,name', 'zone:id,name')
                ->latest('id')->limit(50)->get(),
            'stats' => [
                'bills' => $customer->invoices()->where('status', 'paid')->count(),
                'spent' => (float) $customer->invoices()->where('status', 'paid')->sum('total'),
                'recharged' => (float) $customer->transactions()->where('type', 'recharge')->sum('amount_paid'),
                'redeemed' => (int) -$customer->transactions()->where('type', 'redeem')->sum('coins'),
            ],
        ];
    }

    public function store(Request $request)
    {
        $data = $this->validated($request);

        return DB::transaction(function () use ($data, $request) {
            $customer = Customer::create($data + ['created_by' => $request->user()->id]);

            return response()->json(['customer' => $customer->fresh(), 'welcome' => null], 201);
        });
    }

    public function update(Request $request, Customer $customer)
    {
        $customer->update($this->validated($request, $customer));

        return $customer;
    }

    public function recharge(Request $request, Customer $customer)
    {
        $data = $request->validate([
            'amount' => ['required', 'numeric', 'min:1', 'max:100000'],
            'payment_mode' => ['required', Rule::in(['cash', 'card', 'upi'])],
        ]);
        $zoneId = $this->requireZone($request);
        $amount = round((float) $data['amount'], 2);
        $rate = max(0.01, (float) (Setting::all_values()['coins_per_rupee'] ?: 1));
        $coins = (int) floor($amount * $rate);

        $txns = DB::transaction(fn () => [
            $this->post($customer, $request, 'recharge', $coins, ['amount_paid' => $amount, 'payment_mode' => $data['payment_mode'], 'zone_id' => $zoneId]),
        ]);

        return response()->json(['customer' => $customer->fresh(), 'transactions' => $txns], 201);
    }

    public function redeem(Request $request, Customer $customer)
    {
        $data = $request->validate([
            'items' => ['required', 'array', 'min:1'],
            'items.*.product_id' => ['required', 'integer', 'distinct', 'exists:products,id'],
            'items.*.qty' => ['required', 'integer', 'min:1', 'max:99'],
        ]);
        $zoneId = $this->requireZone($request);
        $products = Product::whereIn('id', collect($data['items'])->pluck('product_id'))
            ->where('zone_id', $zoneId)->where('is_active', true)->whereNotNull('coin_price')->get()->keyBy('id');

        $lines = [];
        $total = 0;
        foreach ($data['items'] as $item) {
            $p = $products->get($item['product_id']);
            if (! $p) {
                throw ValidationException::withMessages(['items' => 'One of the rides cannot be paid with coins in this zone.']);
            }
            $lineCoins = $p->coin_price * $item['qty'];
            $total += $lineCoins;
            $lines[] = ['product_id' => $p->id, 'name' => $p->name, 'qty' => $item['qty'], 'coins' => $lineCoins];
        }

        $txn = DB::transaction(function () use ($customer, $request, $zoneId, $total, $lines) {
            $txn = $this->post($customer, $request, 'redeem', -$total, ['note' => count($lines).' ride(s)', 'zone_id' => $zoneId]);
            $txn->items()->createMany($lines);

            return $txn->load('items');
        });

        return response()->json(['customer' => $customer->fresh(), 'transaction' => $txn], 201);
    }

    /** Admin correction, e.g. a ride that did not run. Requires a reason. */
    public function adjust(Request $request, Customer $customer)
    {
        $data = $request->validate([
            'coins' => ['required', 'integer', 'not_in:0', 'between:-100000,100000'],
            'reason' => ['required', 'string', 'max:255'],
        ]);
        $txn = DB::transaction(fn () => $this->post($customer, $request, 'adjust', $data['coins'], ['note' => $data['reason'], 'zone_id' => $this->zoneId($request)]));

        return response()->json(['customer' => $customer->fresh(), 'transaction' => $txn], 201);
    }

    /** Writes one ledger row and moves the balance, with the customer row locked. */
    private function post(Customer $customer, Request $request, string $type, int $coins, array $extra = []): CoinTransaction
    {
        $locked = Customer::whereKey($customer->id)->lockForUpdate()->first();
        $balance = $locked->coin_balance + $coins;
        if ($balance < 0) {
            throw ValidationException::withMessages([
                'coins' => "Not enough coins: balance is {$locked->coin_balance}, needs ".abs($coins).'.',
            ]);
        }
        $locked->update(['coin_balance' => $balance]);

        return CoinTransaction::create($extra + [
            'customer_id' => $customer->id,
            'type' => $type,
            'coins' => $coins,
            'balance_after' => $balance,
            'user_id' => $request->user()->id,
        ])->load('user:id,name', 'offer:id,name', 'zone:id,name');
    }

    private function validated(Request $request, ?Customer $customer = null): array
    {
        $request->merge(['phone' => self::normalizePhone($request->phone)]);

        return $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'phone' => ['required', 'regex:/^[6-9]\d{9}$/', Rule::unique('customers')->ignore($customer)],
            'address' => ['required', 'string', 'max:500'],
            'email' => ['nullable', 'email', 'max:255'],
            'dob' => ['nullable', 'date', 'before:today'],
        ], [
            'phone.regex' => 'Enter a valid 10-digit mobile number.',
            'phone.unique' => 'A customer with this phone number is already registered.',
            'address.required' => 'Enter the customer address.',
        ]);
    }

    public static function normalizePhone(?string $phone): ?string
    {
        $digits = preg_replace('/\D/', '', (string) $phone);

        return $digits === '' ? null : (strlen($digits) > 10 ? substr($digits, -10) : $digits);
    }
}
