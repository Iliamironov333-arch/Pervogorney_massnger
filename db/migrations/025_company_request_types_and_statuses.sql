ALTER TABLE messenger.company_requests
  DROP CONSTRAINT IF EXISTS company_requests_request_type_check;
ALTER TABLE messenger.company_requests
  ADD CONSTRAINT company_requests_request_type_check
  CHECK (request_type = ANY (ARRAY[
    'profession_change',
    'project_item',
    'project_room',
    'leave_request',
    'subscription_topup',
    'subscription_activation'
  ]::text[]));
ALTER TABLE messenger.company_requests
  DROP CONSTRAINT IF EXISTS company_requests_status_check;
ALTER TABLE messenger.company_requests
  ADD CONSTRAINT company_requests_status_check
  CHECK (status = ANY (ARRAY['pending','approved','rejected','cancelled']::text[]));