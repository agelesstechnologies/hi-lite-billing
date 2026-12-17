<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Customer extends Model
{
    protected $fillable = ['name', 'phone', 'address', 'email', 'dob', 'coin_balance', 'created_by'];

    protected $casts = ['coin_balance' => 'integer', 'dob' => 'date:Y-m-d'];

    protected $appends = ['code'];

    /** Customer ID shown everywhere, e.g. HB-C00001. Derived from the primary key. */
    public function getCodeAttribute(): string
    {
        return self::codeFor($this->id);
    }

    public static function codeFor(?int $id): string
    {
        return 'HB-C'.str_pad((string) $id, 5, '0', STR_PAD_LEFT);
    }

    /** "HB-C00012", "hbc12", "C12" -> 12; anything else -> null. */
    public static function idFromCode(string $text): ?int
    {
        return preg_match('/^\s*(?:hb-?)?c-?0*(\d{1,9})\s*$/i', $text, $m) ? (int) $m[1] : null;
    }

    public function transactions()
    {
        return $this->hasMany(CoinTransaction::class);
    }

    public function invoices()
    {
        return $this->hasMany(Invoice::class);
    }
}
