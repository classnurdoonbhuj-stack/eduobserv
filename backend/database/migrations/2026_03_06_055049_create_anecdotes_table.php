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
        Schema::create('anecdotes', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id')->constrained('schools')->onDelete('cascade');
            $table->uuid('student_id')->constrained('students')->onDelete('cascade');
            $table->foreignId('user_id')->constrained('users')->onDelete('cascade'); // teacher who created
            $table->text('observation_text');
            $table->string('category')->nullable(); // Academic, Behavioral, etc
            $table->enum('tone', ['Positive', 'Neutral', 'Needs Improvement'])->default('Neutral');
            $table->json('behavior_tags')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('anecdotes');
    }
};
