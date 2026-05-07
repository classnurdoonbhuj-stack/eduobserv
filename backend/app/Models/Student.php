<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use App\Models\Traits\BelongsToSchool;

class Student extends Model
{
    /** @use HasFactory<\Database\Factories\StudentFactory> */
    use HasFactory, HasUuids, BelongsToSchool;

    protected $fillable = [
        'school_id',
        'school_class_id',
        'first_name',
        'last_name',
        'avatar_initials',
    ];

    public function school()
    {
        return $this->belongsTo(School::class);
    }

    public function schoolClass()
    {
        return $this->belongsTo(SchoolClass::class);
    }

    public function anecdotes()
    {
        return $this->hasMany(Anecdote::class);
    }
}
