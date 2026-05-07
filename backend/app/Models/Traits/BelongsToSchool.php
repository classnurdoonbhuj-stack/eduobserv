<?php

namespace App\Models\Traits;

use App\Models\Scopes\SchoolScope;
use Illuminate\Support\Facades\Auth;

trait BelongsToSchool
{
    /**
     * The "booted" method of the model.
     * Hooks into standard Eloquent events.
     */
    protected static function bootBelongsToSchool(): void
    {
        // Automatically apply the SchoolScope to all queries for this model
        static::addGlobalScope(new SchoolScope);

        // Automatically assign the school_id when creating a new model if the user is scoped
        static::creating(function ($model) {
            if (Auth::check() && Auth::user()->role !== 'super_admin' && empty($model->school_id)) {
                $model->school_id = Auth::user()->school_id;
            }
        });
    }

    /**
     * Relationship to the School
     */
    public function school()
    {
        return $this->belongsTo(\App\Models\School::class);
    }
}
