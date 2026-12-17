<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\Invoice;
use App\Models\Product;
use App\Models\Zone;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class InvoiceController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();

        return Invoice::with('user:id,name', 'zone:id,name')
            ->withCount('items')
            ->when($this->zoneId($request), fn ($q, $zone) => $q->where('zone_id', $zone))
            // Cashiers only see their own bills.
            ->when($user->hasRole('cashier'), fn ($q) => $q->where('user_id', $user->id))
            ->when($request->filled('from'), fn ($q) => $q->whereDate('created_at', '>=', $request->from))
            ->when($request->filled('to'), fn ($q) => $q->whereDate('created_at', '<=', $request->to))
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->status))
            ->when($request->filled('payment_mode'), fn ($q) => $q->where('payment_mode', $request->payment_mode))
            ->when($request->filled('q'), fn ($q) => $q->where(fn ($w) => $w
                ->where('invoice_no', 'like', '%'.$request->q.'%')
                ->orWhere('customer_name', 'like', '%'.$request->q.'%')
                ->orWhere('customer_phone', 'like', '%'.$request->q.'%')
                ->when(Customer::idFromCode($request->q), fn ($x, $id) => $x->orWhere('customer_id', $id))))
            ->latest('id')
            ->paginate(25);
    }

    public function show(Request $request, Invoice $invoice)
    {
        $this->authorizeView($request, $invoice);

        return $invoice->load('items', 'user:id,name', 'offer:id,name', 'zone:id,name');
    }

    public function store(Request $request)
    {
        // Accept "98765 43210", "+91 98765-43210" etc.; store the 10-digit number.
        if ($request->filled('customer_phone')) {
            $digits = preg_replace('/\D/', '', (string) $request->customer_phone);
            $request->merge(['customer_phone' => strlen($digits) > 10 ? substr($digits, -10) : $digits]);
        }

        $data = $request->validate([
            'items' => ['required', 'array', 'min:1'],
            'items.*.product_id' => ['required', 'integer', 'distinct', 'exists:products,id'],
            'items.*.qty' => ['required', 'integer', 'min:1', 'max:999'],
            'discount' => ['nullable', 'numeric', 'min:0'],
            'payment_mode' => ['required', Rule::in(['cash', 'card', 'upi', 'mixed'])],
            'amount_received' => ['nullable', 'numeric', 'min:0'],
            // Mixed bills: the UPI part and the cash part must add up to the total.
            'upi_amount' => ['nullable', 'required_if:payment_mode,mixed', 'numeric', 'min:0'],
            'cash_amount' => ['nullable', 'required_if:payment_mode,mixed', 'numeric', 'min:0'],
            'upi_method' => ['nullable', Rule::in(['standee', 'qr'])],
            'customer_name' => ['nullable', 'string', 'max:100'],
            'customer_phone' => ['required', 'regex:/^[6-9]\d{9}$/'],
        ], [
            'customer_phone.required' => 'Enter the customer phone number.',
            'customer_phone.regex' => 'Enter a valid 10-digit mobile number.',
        ]);

        // Bills are only for registered customers (registered in Customers with name, phone and address).
        $customer = Customer::where('phone', $data['customer_phone'])->first();
        if (! $customer) {
            throw ValidationException::withMessages(['customer_phone' => 'This customer is not registered. Register them first, then bill.']);
        }

        $zoneId = $this->requireZone($request);
        $products = Product::whereIn('id', collect($data['items'])->pluck('product_id'))
            ->where('is_active', true)->where('zone_id', $zoneId)->get()->keyBy('id');

        $lines = [];
        $gross = 0;
        foreach ($data['items'] as $item) {
            $product = $products->get($item['product_id']);
            if (! $product) {
                throw ValidationException::withMessages(['items' => 'One of the items is not available in this zone.']);
            }
            $lineGross = round($product->price * $item['qty'], 2);
            $gross += $lineGross;
            $lines[] = compact('product', 'lineGross') + ['qty' => $item['qty']];
        }

        $discount = round((float) ($data['discount'] ?? 0), 2);
        if ($discount > $gross) {
            throw ValidationException::withMessages(['discount' => 'Discount cannot be more than the bill amount.']);
        }
        if ($discount > 0 && $request->user()->hasRole('cashier')) {
            throw ValidationException::withMessages(['discount' => 'Only an admin can give a discount.']);
        }

        // Offers were removed; new bills carry none (old bills keep theirs).
        [$offer, $offerDiscount] = [null, 0];

        // Prices are GST inclusive: the discount is spread across lines in
        // proportion to their value, then each line's tax is backed out.
        $factor = $gross > 0 ? ($gross - $discount) / $gross : 0;
        $items = [];
        $taxable = $tax = 0;
        foreach ($lines as $line) {
            $net = round($line['lineGross'] * $factor, 2);
            $rate = $line['product']->gst_rate;
            $lineTaxable = round($net / (1 + $rate / 100), 2);
            $lineTax = round($net - $lineTaxable, 2);
            $taxable += $lineTaxable;
            $tax += $lineTax;
            $items[] = [
                'product_id' => $line['product']->id,
                'name' => $line['product']->name,
                'hsn_sac' => $line['product']->hsn_sac,
                'price' => $line['product']->price,
                'qty' => $line['qty'],
                'gst_rate' => $rate,
                'taxable' => $lineTaxable,
                'tax' => $lineTax,
                'amount' => $net,
            ];
        }

        $cgst = round($tax / 2, 2);
        $sgst = round($tax - $cgst, 2);
        $exact = round($taxable + $cgst + $sgst, 2);
        $total = round($exact);

        if ($data['payment_mode'] === 'cash' && isset($data['amount_received']) && $data['amount_received'] < $total) {
            throw ValidationException::withMessages(['amount_received' => 'Cash received is less than the bill total.']);
        }

        // How the total splits between tenders (kept for every bill so reports can add them up).
        $mode = $data['payment_mode'];
        [$cashAmount, $upiAmount] = match ($mode) {
            'cash' => [$total, 0],
            'upi' => [0, $total],
            'card' => [0, 0],
            'mixed' => [round((float) $data['cash_amount'], 2), round((float) $data['upi_amount'], 2)],
        };
        if ($mode === 'mixed') {
            if ($cashAmount <= 0 || $upiAmount <= 0) {
                throw ValidationException::withMessages(['upi_amount' => 'A mixed payment needs both a UPI part and a cash part. Use Cash or UPI instead.']);
            }
            if (abs($cashAmount + $upiAmount - $total) > 0.009) {
                throw ValidationException::withMessages(['upi_amount' => 'UPI + cash must add up to the bill total of ₹'.number_format($total, 2).'.']);
            }
        }
        $upiMethod = in_array($mode, ['upi', 'mixed'], true) ? ($data['upi_method'] ?? 'standee') : null;

        $invoice = DB::transaction(function () use ($request, $data, $customer, $zoneId, $gross, $discount, $offer, $offerDiscount, $taxable, $cgst, $sgst, $exact, $total, $items, $cashAmount, $upiAmount, $upiMethod) {
            $invoice = Invoice::create([
                'zone_id' => $zoneId,
                'invoice_no' => $this->nextNumber($zoneId),
                'user_id' => $request->user()->id,
                'customer_id' => $customer->id,
                'offer_id' => $offer?->id,
                'offer_discount' => $offerDiscount,
                'customer_name' => $customer->name,
                'customer_phone' => $data['customer_phone'],
                'subtotal' => $gross,
                'discount' => $discount,
                'taxable' => $taxable,
                'cgst' => $cgst,
                'sgst' => $sgst,
                'round_off' => round($total - $exact, 2),
                'total' => $total,
                'payment_mode' => $data['payment_mode'],
                'amount_received' => $data['payment_mode'] === 'cash' ? ($data['amount_received'] ?? $total) : $total,
                'cash_amount' => $cashAmount,
                'upi_amount' => $upiAmount,
                'upi_method' => $upiMethod,
            ]);
            $invoice->items()->createMany($items);

            return $invoice;
        });

        return response()->json($invoice->load('items', 'user:id,name', 'offer:id,name', 'zone:id,name'), 201);
    }

    public function cancel(Request $request, Invoice $invoice)
    {
        $data = $request->validate(['reason' => ['required', 'string', 'max:255']]);
        if ($invoice->status === 'cancelled') {
            throw ValidationException::withMessages(['reason' => 'This bill is already cancelled.']);
        }

        $invoice->update([
            'status' => 'cancelled',
            'cancel_reason' => $data['reason'],
            'cancelled_by' => $request->user()->id,
            'cancelled_at' => now(),
        ]);

        return $invoice->load('items', 'user:id,name', 'offer:id,name', 'zone:id,name');
    }

    /** Sequential per zone and Indian financial year (April-March), e.g. HB/26-27/00042. */
    private function nextNumber(int $zoneId): string
    {
        $now = now();
        $startYear = $now->month >= 4 ? $now->year : $now->year - 1;
        $fy = sprintf('%02d-%02d', $startYear % 100, ($startYear + 1) % 100);
        $prefix = Zone::whereKey($zoneId)->value('bill_prefix') ?: 'HB';
        $stem = "{$prefix}/{$fy}/";

        $last = Invoice::where('invoice_no', 'like', $stem.'%')->lockForUpdate()
            ->orderByDesc('id')->value('invoice_no');
        $seq = $last ? ((int) substr($last, strlen($stem))) + 1 : 1;

        return $stem.str_pad((string) $seq, 5, '0', STR_PAD_LEFT);
    }

    private function authorizeView(Request $request, Invoice $invoice): void
    {
        $user = $request->user();
        if ($user->hasRole('cashier') && $invoice->user_id !== $user->id) {
            abort(403, 'You can only view your own bills.');
        }
    }
}
