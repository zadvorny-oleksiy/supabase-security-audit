-- F8: "I have paid this invoice" was a raw UPDATE from the browser, so a visitor could send any column.
-- Visitors now call a function that can only mark a sent invoice as paid and attach a note.
create function public.mark_invoice_paid(p_id bigint, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.invoices
  set status = 'paid', paid_at = now(), payer_note = nullif(left(p_note, 2000), '')
  where id = p_id and status = 'sent';
end;
$$;

revoke execute on function public.mark_invoice_paid(bigint, text) from public;
grant execute on function public.mark_invoice_paid(bigint, text) to anon, authenticated;

revoke insert, update, delete on public.invoices from anon;
