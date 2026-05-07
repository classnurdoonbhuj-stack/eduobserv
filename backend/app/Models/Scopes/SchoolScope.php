<?php

namespace App\Models\Scopes;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Scope;
use Illuminate\Support\Facades\Auth;

class SchoolScope implements Scope
{
    /**
     * Apply the scope to a given Eloquent query builder.
     */
    public function apply(Builder $builder, Model $model): void
    {
        // Only apply if user is authenticated and is NOT a super_admin
        if (Auth::check() && Auth::user()->role !== 'super_admin') {
            $builder->where($model->getTable() . '.school_id', Auth::user()->school_id);
        }
    }
}
