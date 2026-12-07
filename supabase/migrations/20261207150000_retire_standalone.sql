-- A Sterilization user (not supervisor) may take an instrument out of use: at its usage limit, after a wear
-- check, or, during composition of a Set, damaged beyond repair («Απόσυρση από το Σετ & συνέχεια»).
--
-- The app saves a retired instrument as a standalone record (mode STANDALONE, no Set). The guard of
-- 20261009120100 allowed the retirement only with the mode unchanged, so a Sterilization user's retirement
-- of an instrument in a Set was refused as a whole and the instrument stayed in its Set. Only that clause
-- changes: the retirement is allowed with the mode kept or STANDALONE; every other move stays as it was.

create or replace function public.supervisor_guard_instrument() returns trigger
language plpgsql security definer set search_path = public as $fn$
declare
  allowed boolean;
begin
  if public."current_role"() is distinct from 'STERILIZATION' or public.is_platform_admin() then
    return new;
  end if;
  if (new.photos is distinct from old.photos or new.image_url is distinct from old.image_url)
    and not public.role_has_permission('asset.photos.manage') then
    new.photos := old.photos;
    new.image_url := old.image_url;
  end if;
  if public.is_asset_manager() then
    return new;
  end if;
  new.barcode := old.barcode;
  new.legacy_barcodes := old.legacy_barcodes;
  new.code := old.code;
  new.name := old.name;
  new.specialty := old.specialty;
  new.manufacturer := old.manufacturer;
  new.serial_number := old.serial_number;
  new.purchase_date := old.purchase_date;
  new.warranty_until := old.warranty_until;
  new.cost := old.cost;
  new.notes := old.notes;
  new.color_mode := old.color_mode;
  new.color_tapes := old.color_tapes;
  new.ownership := old.ownership;
  new.owner_name := old.owner_name;
  new.max_uses := old.max_uses;
  new.wear_check := old.wear_check;
  new.multi_use := old.multi_use;
  if new.set_id is distinct from old.set_id or new.mode is distinct from old.mode then
    allowed :=
      -- Out of use (at its usage limit, after a wear check, or damaged beyond repair): it leaves its Set,
      -- keeping its mode or becoming a standalone record, as the app now saves it.
      (new.state = 'RETIRED' and new.set_id is null and new.mode in (old.mode, 'STANDALONE'))
      or (public.role_has_permission('stock.manage') and (
        -- Replacing from Stock: a Stock instrument goes into a Set ...
        (old.mode = 'STOCK' and old.state = 'IN_STOCK' and old.set_id is null
          and new.mode = 'SET_MEMBER' and new.set_id is not null)
        -- ... and the one it replaces leaves the Set for Service.
        or (old.set_id is not null and new.set_id is null and new.mode = 'STANDALONE' and new.state = 'SERVICE')
        -- Back to Stock from Lost or Service.
        or (old.state in ('LOST', 'SERVICE') and new.mode = 'STOCK' and new.state = 'IN_STOCK'
          and new.set_id is null)));
    if not allowed then
      -- The move is refused as a whole: the instrument stays where it was.
      new.set_id := old.set_id;
      new.mode := old.mode;
      new.state := old.state;
      new.department := old.department;
    end if;
  end if;
  return new;
end $fn$;

revoke execute on function public.supervisor_guard_instrument() from public, anon, authenticated;
