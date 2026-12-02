CREATE TABLE public.places (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'restaurant',
  cravings text[] NOT NULL DEFAULT '{}',
  tags text NOT NULL DEFAULT '',
  rating text NOT NULL DEFAULT '',
  closes text NOT NULL DEFAULT '',
  eta text NOT NULL DEFAULT '',
  fee text NOT NULL DEFAULT '',
  badge text,
  image text,
  student_deal boolean NOT NULL DEFAULT false,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  sort int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.places TO anon, authenticated;
GRANT ALL ON public.places TO service_role;
ALTER TABLE public.places ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view places" ON public.places FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.dishes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  place_name text NOT NULL DEFAULT '',
  ingredients text NOT NULL DEFAULT '',
  price numeric(10,2) NOT NULL DEFAULT 0,
  badge text,
  image text,
  sort int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.dishes TO anon, authenticated;
GRANT ALL ON public.dishes TO service_role;
ALTER TABLE public.dishes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view dishes" ON public.dishes FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  email text,
  items jsonb NOT NULL DEFAULT '[]',
  mode text NOT NULL DEFAULT 'delivery',
  address text,
  subtotal numeric(10,2) NOT NULL DEFAULT 0,
  fee numeric(10,2) NOT NULL DEFAULT 0,
  discount numeric(10,2) NOT NULL DEFAULT 0,
  total numeric(10,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'received',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own orders" ON public.orders FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users create own orders" ON public.orders FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND status = 'received');

CREATE TABLE public.favorites (
  user_id uuid NOT NULL,
  place_id uuid NOT NULL REFERENCES public.places(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, place_id)
);
GRANT SELECT, INSERT, DELETE ON public.favorites TO authenticated;
GRANT ALL ON public.favorites TO service_role;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own favorites" ON public.favorites FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users add own favorites" ON public.favorites FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users remove own favorites" ON public.favorites FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.student_signups (
  user_id uuid PRIMARY KEY,
  student_email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.student_signups TO authenticated;
GRANT ALL ON public.student_signups TO service_role;
ALTER TABLE public.student_signups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own student signup" ON public.student_signups FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users add own student signup" ON public.student_signups FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

INSERT INTO public.places (name, kind, cravings, tags, rating, closes, eta, fee, badge, image, student_deal, lat, lng, sort) VALUES
('The Green Table','restaurant','{restaurants,healthy}','Fresh bowls · Salads · Vegetarian','4.9 (240+)','Closes 10 PM','15–25 min','$0.99 delivery','Local favorite','bowl',true,47.6646,-122.3192,1),
('Butter & Crumb','bakery','{bakeries,coffee}','Bakery · Coffee · Breakfast','4.8 (180+)','Closes 7 PM','10–20 min','Free pickup','Fresh from the oven','croissants',false,47.6616,-122.3112,2),
('Slice Society','restaurant','{restaurants,pizza}','Pizza · Italian · Comfort food','4.9 (320+)','Closes 11 PM','20–30 min','$1.49 delivery','Student pick','pizza',true,47.6636,-122.3042,3),
('Pita Corner','restaurant','{restaurants,healthy}','Middle Eastern · Wraps · Vegan','4.7 (150+)','Closes 9 PM','15–20 min','$0.49 delivery','Plant-based','falafel',true,47.6576,-122.3152,4),
('Bun & Co.','restaurant','{restaurants,burgers}','Burgers · Fries · Shakes','4.8 (410+)','Closes 12 AM','20–25 min','$0.99 delivery','Bestseller','burger',true,47.6556,-122.3072,5),
('Bean There','bakery','{coffee,bakeries}','Coffee · Pastries · Study spot','4.6 (90+)','Closes 8 PM','5–15 min','Free pickup','Cozy corner','pesto',false,47.6676,-122.3122,6);

INSERT INTO public.dishes (name, place_name, ingredients, price, badge, image, sort) VALUES
('The crispy chicken burger','Bun & Co.','Brioche bun, crispy chicken thigh, pickles, sriracha mayo, lettuce, tomato',8.50,'Bestseller','burger',1),
('Pesto perfection','The Green Table','Pasta, basil pesto, cherry tomatoes, pine nuts, parmesan, arugula',9.00,'Vegetarian','pesto',2),
('Almond croissant','Butter & Crumb','Butter pastry, almond cream, toasted almond flakes, powdered sugar, vanilla',3.75,'Baked daily','croissants',3),
('Falafel pita pocket','Pita Corner','Homemade falafel, warm pita, tahini, cucumber, tomato, red onion, parsley',6.50,'Plant-based','falafel',4);