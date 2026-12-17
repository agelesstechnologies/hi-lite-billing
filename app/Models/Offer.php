<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class Offer extends Model
{
    public const TYPES = ['recharge_bonus', 'bill_discount', 'welcome_bonus'];

    protected $fillable = ['name', 'type', 'value_type', 'value', 'min_amount', 'max_benefit', 'valid_from', 'valid_to', 'description', 'is_active'];

    protected $casts = [
        'value' => 'float', 'min_amount' => 'float', 'max_benefit' => 'float', 'is_active' => 'boolean',
        'valid_from' => 'date:Y-m-d', 'valid_to' => 'date:Y-m-d',
    ];

    /** Active and inside its validity dates today. */
    public function scopeLive(Builder $q): Builder
    {
        $today = now()->toDateString();

        return $q->where('is_active', true)
            ->where(fn ($w) => $w->whereNull('valid_from')->orWhereDate('valid_from', '<=', $today))
            ->where(fn ($w) => $w->whereNull('valid_to')->orWhereDate('valid_to', '>=', $today));
    }
}
