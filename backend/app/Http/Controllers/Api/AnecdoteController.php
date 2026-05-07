<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

use App\Models\Anecdote;
use Illuminate\Support\Facades\Auth;

class AnecdoteController extends Controller
{
    public function index()
    {
        return Anecdote::with(['student', 'user'])->latest()->get();
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'student_id' => 'required|exists:students,id',
            'observation_text' => 'required|string',
            'category' => 'nullable|string',
            'tone' => 'required|in:Positive,Neutral,Needs Improvement',
            'behavior_tags' => 'nullable|array'
        ]);

        $anecdote = Anecdote::create([
            'user_id' => Auth::id(),
            ...$validated
        ]);

        return response()->json($anecdote->load(['student', 'user']), 201);
    }
}
