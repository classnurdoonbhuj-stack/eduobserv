<?php

namespace Database\Seeders;

use App\Models\User;
use App\Models\School;
use App\Models\SchoolClass;
use App\Models\Student;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // Add a Super Admin
        User::create([
            'name' => 'Super Admin',
            'email' => 'platform@eduobserv.io',
            'password' => Hash::make('password'),
            'role' => 'super_admin'
        ]);

        // Add a Tenant (School)
        $school = School::create([
            'tenant_id' => 'SCH-TEST-001',
            'name' => 'Demo High School',
            'admin_email' => 'admin@demohigh.edu',
            'plan' => 'Pro',
            'status' => 'Active'
        ]);

        // Add a School Admin
        User::create([
            'name' => 'Principal Skinner',
            'email' => 'skinner@demohigh.edu',
            'password' => Hash::make('password'),
            'school_id' => $school->id,
            'role' => 'school_admin'
        ]);

        // Add a Teacher
        User::create([
            'name' => 'Edna Krabappel',
            'email' => 'krabappel@demohigh.edu',
            'password' => Hash::make('password'),
            'school_id' => $school->id,
            'role' => 'teacher'
        ]);

        // Add a Class and Students
        $class = SchoolClass::create([
            'school_id' => $school->id,
            'name' => '4th Grade Science',
            'grade' => '4'
        ]);

        Student::create([
            'school_id' => $school->id,
            'school_class_id' => $class->id,
            'first_name' => 'Bart',
            'last_name' => 'Simpson',
            'avatar_initials' => 'BS'
        ]);
        Student::create([
            'school_id' => $school->id,
            'school_class_id' => $class->id,
            'first_name' => 'Lisa',
            'last_name' => 'Simpson',
            'avatar_initials' => 'LS'
        ]);
    }
}
