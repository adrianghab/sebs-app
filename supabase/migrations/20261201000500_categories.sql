-- Starting trade categories. Seb can add more from the app.
insert into public.trade_categories (slug, label, sort_order) values
  ('pressure_washing', 'Pressure washing', 10),
  ('roofing', 'Roofing', 20),
  ('carpentry', 'Carpentry', 30),
  ('gardening', 'Gardening', 40),
  ('painting', 'Painting', 50),
  ('gutters', 'Gutters', 60),
  ('windows', 'Window cleaning', 70),
  ('sealing', 'Sealing', 80),
  ('plumbing', 'Plumbing', 90),
  ('electrical', 'Electrical', 100)
on conflict (slug) do nothing;
