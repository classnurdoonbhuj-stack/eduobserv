<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function index(Request $request)
    {
        $schoolId = $request->user()->school_id;

        $teachersCount = \App\Models\User::where('school_id', $schoolId)
            ->whereIn('role', ['Teacher', 'School Admin'])
            ->count();

        $studentsCount = \App\Models\Student::where('school_id', $schoolId)->count();

        // Assuming Anecdote model belongsTo Student and we might need to scope it, 
        // but if BelongsToSchool is on Anecdote it's easier. Let's count Anecdote directly.
        $anecdotesCount = \App\Models\Anecdote::whereHas('student', function ($q) use ($schoolId) {
            $q->where('school_id', $schoolId);
        })->count();

        // Let's also fetch recent audit logs
        $recentLogs = \App\Models\AuditLog::with('user:id,first_name,last_name')
            ->where('school_id', $schoolId)
            ->latest()
            ->take(5)
            ->get();

        return response()->json([
            'teachers_count' => $teachersCount,
            'students_count' => $studentsCount,
            'anecdotes_count' => $anecdotesCount,
            'recent_logs' => $recentLogs
        ]);
    }
}
