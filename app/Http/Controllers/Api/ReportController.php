<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CoinRedemptionItem;
use App\Models\CoinTransaction;
use App\Models\Customer;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class ReportController extends Controller
{
    public function dashboard(Request $request)
    {
        $user = $request->user();
        $zone = $this->zoneId($request);
        $paid = fn () => Invoice::where('status', 'paid')
            ->when($zone, fn ($q) => $q->where('zone_id', $zone))
            ->when($user->hasRole('cashier'), fn ($q) => $q->where('user_id', $user->id));

        $today = now()->toDateString();
        $todayQ = $paid()->whereDate('created_at', $today);

        $last7 = $paid()->where('created_at', '>=', now()->subDays(6)->startOfDay())
            ->selectRaw('DATE(created_at) as day, SUM(total) as total, COUNT(*) as bills')
            ->groupBy('day')->pluck('total', 'day');
        $trend = collect(range(6, 0))->map(function ($ago) use ($last7) {
            $d = now()->subDays($ago)->toDateString();

            return ['date' => $d, 'total' => (float) ($last7[$d] ?? 0)];
        });

        return [
            'today' => [
                'sales' => (float) (clone $todayQ)->sum('total'),
                'bills' => (clone $todayQ)->count(),
                // Mixed bills count their cash part as cash and their UPI part as UPI.
                'cash' => (float) (clone $todayQ)->selectRaw("COALESCE(SUM(CASE WHEN payment_mode = 'cash' THEN total WHEN payment_mode = 'mixed' THEN cash_amount ELSE 0 END), 0) as s")->value('s'),
                'card' => (float) (clone $todayQ)->where('payment_mode', 'card')->sum('total'),
                'upi' => (float) (clone $todayQ)->selectRaw("COALESCE(SUM(CASE WHEN payment_mode = 'upi' THEN total WHEN payment_mode = 'mixed' THEN upi_amount ELSE 0 END), 0) as s")->value('s'),
            ],
            'month_sales' => (float) $paid()->where('created_at', '>=', now()->startOfMonth())->sum('total'),
            'trend' => $trend,
            'top_items' => $this->topItems($today, $today, $user->hasRole('cashier') ? $user->id : null, 5, $zone),
            'recent' => $paid()->with('user:id,name')->latest('id')->limit(6)->get(),
        ];
    }

    public function sales(Request $request)
    {
        $data = $request->validate([
            'from' => ['required', 'date'],
            'to' => ['required', 'date', 'after_or_equal:from'],
        ]);
        $from = Carbon::parse($data['from'])->startOfDay();
        $to = Carbon::parse($data['to'])->endOfDay();
        $zone = $this->zoneId($request);
        $base = fn () => Invoice::where('invoices.status', 'paid')->whereBetween('invoices.created_at', [$from, $to])
            ->when($zone, fn ($q) => $q->where('invoices.zone_id', $zone));

        return [
            'summary' => $base()->selectRaw('COUNT(*) as bills, COALESCE(SUM(subtotal),0) as gross,
                COALESCE(SUM(discount),0) as discount, COALESCE(SUM(taxable),0) as taxable,
                COALESCE(SUM(cgst),0) as cgst, COALESCE(SUM(sgst),0) as sgst, COALESCE(SUM(total),0) as total')->first(),
            'cancelled' => Invoice::where('status', 'cancelled')->whereBetween('created_at', [$from, $to])
                ->when($zone, fn ($q) => $q->where('zone_id', $zone))->count(),
            'by_day' => $base()->selectRaw('DATE(created_at) as day, COUNT(*) as bills, SUM(total) as total')
                ->groupBy('day')->orderBy('day')->get(),
            'by_payment' => $base()->selectRaw('payment_mode, COUNT(*) as bills, SUM(total) as total')
                ->groupBy('payment_mode')->get(),
            'by_cashier' => $base()->join('users', 'users.id', '=', 'invoices.user_id')
                ->selectRaw('users.name, COUNT(*) as bills, SUM(invoices.total) as total')
                ->groupBy('users.id', 'users.name')->orderByDesc('total')->get(),
            'by_gst_rate' => InvoiceItem::join('invoices', 'invoices.id', '=', 'invoice_items.invoice_id')
                ->where('invoices.status', 'paid')->whereBetween('invoices.created_at', [$from, $to])
                ->when($zone, fn ($q) => $q->where('invoices.zone_id', $zone))
                ->selectRaw('invoice_items.gst_rate, SUM(invoice_items.taxable) as taxable, SUM(invoice_items.tax) as tax')
                ->groupBy('invoice_items.gst_rate')->orderBy('invoice_items.gst_rate')->get(),
            'by_item' => $this->topItems($from, $to, null, 100, $zone),
        ];
    }

    /** Customer details collected + coin recharges, bonuses and redemptions. */
    public function customers(Request $request)
    {
        $data = $request->validate([
            'from' => ['required', 'date'],
            'to' => ['required', 'date', 'after_or_equal:from'],
        ]);
        $from = Carbon::parse($data['from'])->startOfDay();
        $to = Carbon::parse($data['to'])->endOfDay();
        $zone = $this->zoneId($request);
        // Customers and coin balances are shared; coin activity and bills follow the chosen zone.
        $txn = fn () => CoinTransaction::whereBetween('coin_transactions.created_at', [$from, $to])
            ->when($zone, fn ($q) => $q->where('coin_transactions.zone_id', $zone));

        return [
            'summary' => [
                'new_customers' => Customer::whereBetween('created_at', [$from, $to])->count(),
                'total_customers' => Customer::count(),
                'recharge_amount' => (float) $txn()->where('type', 'recharge')->sum('amount_paid'),
                'recharges' => $txn()->where('type', 'recharge')->count(),
                'coins_sold' => (int) $txn()->where('type', 'recharge')->sum('coins'),
                'bonus_coins' => (int) $txn()->where('type', 'bonus')->sum('coins'),
                'coins_redeemed' => (int) -$txn()->where('type', 'redeem')->sum('coins'),
                'adjusted_coins' => (int) $txn()->where('type', 'adjust')->sum('coins'),
                'outstanding_coins' => (int) Customer::sum('coin_balance'),
            ],
            'recharge_by_mode' => $txn()->where('type', 'recharge')
                ->selectRaw('payment_mode, COUNT(*) as count, SUM(amount_paid) as amount, SUM(coins) as coins')
                ->groupBy('payment_mode')->get(),
            'redeem_by_ride' => CoinRedemptionItem::join('coin_transactions', 'coin_transactions.id', '=', 'coin_redemption_items.coin_transaction_id')
                ->whereBetween('coin_transactions.created_at', [$from, $to])
                ->when($zone, fn ($q) => $q->where('coin_transactions.zone_id', $zone))
                ->selectRaw('coin_redemption_items.name, SUM(coin_redemption_items.qty) as qty, SUM(coin_redemption_items.coins) as coins')
                ->groupBy('coin_redemption_items.name')->orderByDesc('coins')->get(),
            'by_cashier' => $txn()->join('users', 'users.id', '=', 'coin_transactions.user_id')
                ->selectRaw("users.name,
                    SUM(CASE WHEN coin_transactions.type = 'recharge' THEN coin_transactions.amount_paid ELSE 0 END) as recharge_amount,
                    SUM(CASE WHEN coin_transactions.type = 'redeem' THEN -coin_transactions.coins ELSE 0 END) as coins_redeemed,
                    COUNT(DISTINCT coin_transactions.customer_id) as customers")
                ->groupBy('users.id', 'users.name')->get(),
            'customers' => Customer::whereBetween('created_at', [$from, $to])
                ->latest('id')
                ->get(['id', 'name', 'phone', 'address', 'email', 'dob', 'coin_balance', 'created_at']),
        ];
    }

    private function topItems($from, $to, ?int $userId, int $limit, ?int $zone = null)
    {
        return InvoiceItem::join('invoices', 'invoices.id', '=', 'invoice_items.invoice_id')
            ->where('invoices.status', 'paid')
            ->whereBetween('invoices.created_at', [Carbon::parse($from)->startOfDay(), Carbon::parse($to)->endOfDay()])
            ->when($userId, fn ($q) => $q->where('invoices.user_id', $userId))
            ->when($zone, fn ($q) => $q->where('invoices.zone_id', $zone))
            ->select('invoice_items.name', DB::raw('SUM(invoice_items.qty) as qty'), DB::raw('SUM(invoice_items.amount) as amount'))
            ->groupBy('invoice_items.name')->orderByDesc('amount')->limit($limit)->get();
    }
}
