<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\StudentController;
use App\Http\Controllers\Api\AnecdoteController;

Route::post('/login', [AuthController::class, 'login']);

Route::middleware(['auth:sanctum'])->group(function () {
    Route::get('/user', [AuthController::class, 'user']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/dashboard', [\App\Http\Controllers\Api\DashboardController::class, 'index']);

    Route::apiResource('students', StudentController::class)->only(['index']);
    Route::apiResource('anecdotes', AnecdoteController::class)->only(['index', 'store']);
    Route::apiResource('staff', \App\Http\Controllers\Api\StaffController::class)->only(['index', 'store', 'destroy']);
});
