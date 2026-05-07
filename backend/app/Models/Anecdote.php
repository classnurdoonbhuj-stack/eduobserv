<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use App\Models\Traits\BelongsToSchool;

class Anecdote extends Model
{
    /** @use HasFactory<\Database\Factories\AnecdoteFactory> */
    use HasFactory, HasUuids, BelongsToSchool;

    protected $fillable = [
        'school_id',
        'student_id',
        'user_id',
        'observation_text',
        'category',
        'tone',
        'behavior_tags',
    ];

    protected $casts = [
        'behavior_tags' => 'array',
    ];

    public function school()
    {
        return $this->belongsTo(School::class);
    }

    public function student()
    {
        return $this->belongsTo(Student::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
