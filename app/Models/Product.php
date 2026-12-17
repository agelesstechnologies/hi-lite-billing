<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Product extends Model
{
    protected $fillable = ['zone_id', 'category_id', 'name', 'code', 'hsn_sac', 'price', 'coin_price', 'gst_rate', 'is_active'];

    protected $casts = ['price' => 'float', 'coin_price' => 'integer', 'gst_rate' => 'float', 'is_active' => 'boolean'];

    public function zone()
    {
        return $this->belongsTo(Zone::class);
    }

    public function category()
    {
        return $this->belongsTo(Category::class);
    }
}
