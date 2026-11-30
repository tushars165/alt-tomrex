import { useState } from "react";
import { toast } from "sonner";
import { CreditCard, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CardBrand } from "@/components/CardBrand";
import { brandOf, mask, validateNewCard, type Card } from "@/lib/finance";
import * as portal from "@/services/portal";

const fmtCardNum = (v: string) => v.replace(/\D/g, "").slice(0, 16).replace(/(.{4})/g, "$1 ").trim();
const fmtExp = (v: string) => { const d = v.replace(/\D/g, "").slice(0, 4); return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d; };

/** Dialog body for editing a saved card's billing address. Render inside a <Dialog>. */
export function BillingForm({ card, onDone }: { card: Card; onDone: () => void }) {
  const [address, setAddress] = useState(card.address);
  const [zip, setZip] = useState(card.zip);
  const bad = !address.trim() || !/^\d{5}$/.test(zip);
  return (<>
    <DialogHeader icon={MapPin}><DialogTitle>Update billing address</DialogTitle><DialogDescription>{card.brand} {mask(card.last4)}</DialogDescription></DialogHeader>
    <div className="space-y-1.5"><Label htmlFor="addr">Street address</Label><Input id="addr" value={address} onChange={(e) => setAddress(e.target.value)} /></div>
    <div className="space-y-1.5"><Label htmlFor="zip">ZIP</Label><Input id="zip" maxLength={5} inputMode="numeric" value={zip} onChange={(e) => setZip(e.target.value.replace(/\D/g, ""))} /></div>
    <DialogFooter><DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose><Button disabled={bad} onClick={() => { portal.updateBilling(card.id, address, zip).then(() => { toast.success("Record updated successfully"); onDone(); }).catch((e: Error) => toast.error(e.message)); }}>Save</Button></DialogFooter>
  </>);
}

/** Dialog body for saving a new card without paying. Render inside a <Dialog>. */
export function AddCardForm({ onDone }: { onDone: () => void }) {
  const [f, setF] = useState({ number: "", exp: "", cvv: "", zip: "" });
  const [busy, setBusy] = useState(false);
  const brand = brandOf(f.number);
  const err = f.number || f.exp || f.cvv || f.zip ? validateNewCard(f) : null;
  const submit = () => {
    setBusy(true);
    portal.addCard(f).then(() => { toast.success("Card saved"); onDone(); }).catch((e: Error) => toast.error(e.message)).finally(() => setBusy(false));
  };
  return (<>
    <DialogHeader icon={CreditCard}><DialogTitle>Add a card</DialogTitle><DialogDescription>Visa and Mastercard are accepted. Your CVV is used to verify the card and is never stored.</DialogDescription></DialogHeader>
    <div className="space-y-3">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between"><Label htmlFor="cn">Card number</Label>{brand && <CardBrand brand={brand} />}</div>
        <Input id="cn" inputMode="numeric" autoComplete="cc-number" placeholder="1234 5678 9012 3456" className="font-mono" value={f.number} onChange={(e) => setF({ ...f, number: fmtCardNum(e.target.value) })} />
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div className="space-y-1.5"><Label htmlFor="ce">Expiry</Label><Input id="ce" autoComplete="cc-exp" placeholder="MM/YY" value={f.exp} onChange={(e) => setF({ ...f, exp: fmtExp(e.target.value) })} /></div>
        <div className="space-y-1.5"><Label htmlFor="cv">CVV</Label><Input id="cv" type="password" inputMode="numeric" autoComplete="cc-csc" maxLength={4} value={f.cvv} onChange={(e) => setF({ ...f, cvv: e.target.value.replace(/\D/g, "") })} /></div>
        <div className="space-y-1.5"><Label htmlFor="cz">Billing ZIP</Label><Input id="cz" inputMode="numeric" maxLength={5} value={f.zip} onChange={(e) => setF({ ...f, zip: e.target.value.replace(/\D/g, "") })} /></div>
      </div>
      {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
    </div>
    <DialogFooter><DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose><Button disabled={busy || !f.number || validateNewCard(f) !== null} onClick={submit}>{busy ? "Saving…" : "Save card"}</Button></DialogFooter>
  </>);
}
