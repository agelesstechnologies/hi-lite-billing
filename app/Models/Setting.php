<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Setting extends Model
{
    public const DEFAULTS = [
        'business_name' => 'HiLITE Boulevard',
        'legal_name' => '',
        'gstin' => '',
        'address' => 'Funtopia',
        'phone' => '',
        'invoice_prefix' => 'HB',
        'receipt_footer' => 'Thank you! Visit again.',
        'coins_per_rupee' => '1',
        'upi_id' => '',   // shop UPI ID (VPA) for the dynamic QR at billing, e.g. hilite@okaxis
        'upi_name' => '', // payee name shown in the customer's UPI app
    ];

    public $incrementing = false;
    public $timestamps = false;
    protected $primaryKey = 'key';
    protected $keyType = 'string';
    protected $fillable = ['key', 'value'];

    public static function all_values(): array
    {
        return array_merge(self::DEFAULTS, self::query()->pluck('value', 'key')->all());
    }
}
