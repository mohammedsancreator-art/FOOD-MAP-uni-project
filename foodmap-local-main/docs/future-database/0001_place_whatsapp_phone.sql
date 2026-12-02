-- Restaurant WhatsApp number used to open a pre-filled customer order message.
ALTER TABLE public.places ADD COLUMN IF NOT EXISTS phone_number text NOT NULL DEFAULT '';
