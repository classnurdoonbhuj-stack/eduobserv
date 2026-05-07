<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('schools', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('tenant_id')->unique();
            $table->string('name');
            $table->string('admin_email');
            $table->enum('plan', ['Basic', 'Pro', 'Enterprise'])->default('Basic');
            $table->enum('status', ['Active', 'Trial', 'Suspended'])->default('Trial');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('schools');
    }
};
