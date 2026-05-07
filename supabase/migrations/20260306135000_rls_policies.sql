-- EduObserve Supabase RLS Policies
-- Multi-tenant isolation by school_id and Role-Based Access Control (RBAC)

-- Function to get the current user's school_id from their profile
CREATE OR REPLACE FUNCTION get_my_school_id()
RETURNS UUID AS $$
  SELECT school_id FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE;

-- Function to get the current user's role from their profile
CREATE OR REPLACE FUNCTION get_my_role()
RETURNS TEXT AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE;

-------------------------------------------------------------------------------
-- 1. SCHOOLS POLICIES
-------------------------------------------------------------------------------
CREATE POLICY "Users can view their own school"
ON schools FOR SELECT
TO authenticated
USING (id = get_my_school_id() OR get_my_role() = 'super_admin');

-------------------------------------------------------------------------------
-- 2. PROFILES POLICIES
-------------------------------------------------------------------------------
CREATE POLICY "Users can view all profiles in their school"
ON profiles FOR SELECT
TO authenticated
USING (school_id = get_my_school_id() OR get_my_role() = 'super_admin');

CREATE POLICY "School Admins can manage profiles in their school"
ON profiles FOR ALL
TO authenticated
USING (school_id = get_my_school_id() AND get_my_role() = 'school_admin' OR get_my_role() = 'super_admin')
WITH CHECK (school_id = get_my_school_id() AND get_my_role() = 'school_admin' OR get_my_role() = 'super_admin');

-------------------------------------------------------------------------------
-- 3. CLASSES POLICIES
-------------------------------------------------------------------------------
CREATE POLICY "Users can view classes in their school"
ON classes FOR SELECT
TO authenticated
USING (school_id = get_my_school_id() OR get_my_role() = 'super_admin');

CREATE POLICY "School Admins can manage classes"
ON classes FOR ALL
TO authenticated
USING (school_id = get_my_school_id() AND (get_my_role() = 'school_admin' OR get_my_role() = 'principal') OR get_my_role() = 'super_admin')
WITH CHECK (school_id = get_my_school_id() AND (get_my_role() = 'school_admin' OR get_my_role() = 'principal') OR get_my_role() = 'super_admin');

-------------------------------------------------------------------------------
-- 4. STUDENTS POLICIES
-------------------------------------------------------------------------------
CREATE POLICY "Users can view students in their school"
ON students FOR SELECT
TO authenticated
USING (school_id = get_my_school_id() OR get_my_role() = 'super_admin');

CREATE POLICY "School Admins can manage students"
ON students FOR ALL
TO authenticated
USING (school_id = get_my_school_id() AND (get_my_role() = 'school_admin' OR get_my_role() = 'principal') OR get_my_role() = 'super_admin')
WITH CHECK (school_id = get_my_school_id() AND (get_my_role() = 'school_admin' OR get_my_role() = 'principal') OR get_my_role() = 'super_admin');

-------------------------------------------------------------------------------
-- 5. ANECDOTES POLICIES
-------------------------------------------------------------------------------
CREATE POLICY "School staff can view anecdotes in their school"
ON anecdotes FOR SELECT
TO authenticated
USING (school_id = get_my_school_id() OR get_my_role() = 'super_admin');

CREATE POLICY "Teachers can manage their own anecdotes"
ON anecdotes FOR ALL
TO authenticated
USING (teacher_id = auth.uid() OR get_my_role() = 'super_admin')
WITH CHECK (teacher_id = auth.uid() OR get_my_role() = 'super_admin');

CREATE POLICY "Admins can manage all anecdotes in school"
ON anecdotes FOR ALL
TO authenticated
USING (school_id = get_my_school_id() AND (get_my_role() = 'school_admin' OR get_my_role() = 'principal') OR get_my_role() = 'super_admin')
WITH CHECK (school_id = get_my_school_id() AND (get_my_role() = 'school_admin' OR get_my_role() = 'principal') OR get_my_role() = 'super_admin');

-------------------------------------------------------------------------------
-- 6. SYSTEM AUDIT LOG POLICIES
-------------------------------------------------------------------------------
CREATE POLICY "Users can insert audit logs for their school"
ON system_audit_log FOR INSERT
TO authenticated
WITH CHECK (school_id = get_my_school_id() OR get_my_role() = 'super_admin');

CREATE POLICY "Admins can view audit logs for their school"
ON system_audit_log FOR SELECT
TO authenticated
USING (school_id = get_my_school_id() AND get_my_role() = 'school_admin' OR get_my_role() = 'super_admin');
