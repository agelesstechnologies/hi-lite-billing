<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\CustomerController;
use App\Http\Controllers\Api\InvoiceController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\SettingController;
use App\Http\Controllers\Api\UserController;
use App\Http\Controllers\Api\ZoneController;
use Illuminate\Support\Facades\Route;

Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
Route::get('/demo-logins', [AuthController::class, 'demoLogins']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);

    // Everyone signed in.
    Route::get('/dashboard', [ReportController::class, 'dashboard']);
    Route::get('/settings', [SettingController::class, 'index']);
    Route::get('/categories', [CategoryController::class, 'index']);
    Route::get('/products', [ProductController::class, 'index']);
    Route::get('/invoices', [InvoiceController::class, 'index']);
    // Billing is the counter cashiers' job (Ride1 / Ride2); admin and manager do not bill.
    Route::post('/invoices', [InvoiceController::class, 'store'])->middleware('role:cashier');
    Route::get('/invoices/{invoice}', [InvoiceController::class, 'show']);
    Route::get('/zones', [ZoneController::class, 'index']);

    // Customers & coins: everyone can look up; counter staff (cashier, admin) register, recharge and redeem.
    Route::get('/customers', [CustomerController::class, 'index']);
    Route::get('/customers/lookup', [CustomerController::class, 'lookup']);
    Route::get('/customers/{customer}', [CustomerController::class, 'show']);
    Route::middleware('role:admin,cashier')->group(function () {
        Route::post('/customers', [CustomerController::class, 'store']);
        Route::put('/customers/{customer}', [CustomerController::class, 'update']);
        Route::post('/customers/{customer}/recharge', [CustomerController::class, 'recharge']);
        Route::post('/customers/{customer}/redeem', [CustomerController::class, 'redeem']);
    });

    Route::middleware('role:admin,manager')->group(function () {
        Route::post('/invoices/{invoice}/cancel', [InvoiceController::class, 'cancel']);
        Route::get('/reports/sales', [ReportController::class, 'sales']);
        Route::get('/reports/customers', [ReportController::class, 'customers']);
        // Admin and manager add and edit rides / items; deleting stays admin-only.
        Route::post('/products', [ProductController::class, 'store']);
        Route::put('/products/{product}', [ProductController::class, 'update']);
    });

    // Admin only: categories, deleting items, users, settings, zones, coin adjustments.
    Route::middleware('role:admin')->group(function () {
        Route::apiResource('categories', CategoryController::class)->except(['index', 'show']);
        Route::delete('/products/{product}', [ProductController::class, 'destroy']);
        Route::apiResource('users', UserController::class)->except(['show', 'destroy']);
        Route::put('/settings', [SettingController::class, 'update']);
        Route::apiResource('zones', ZoneController::class)->only(['store', 'update']);
        Route::post('/customers/{customer}/adjust', [CustomerController::class, 'adjust']);
    });
});
