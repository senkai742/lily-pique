import { ChevronDown, MapPin, UserRound, Plus } from "lucide-react";
import type { Address, Details } from "@/lib/address-book";
import LoadingButton from "@/app/components/LoadingButton";
import { manageAddress, saveContact } from "./actions";

const input = "mt-1 block w-full rounded-xl border border-primary/25 bg-white px-3 py-2.5 text-base";
const button = "rounded-full bg-[#684366] px-5 py-2.5 text-sm font-medium text-white";
function AddressEditor({ item, userId }: { item?: Address; userId: string }) {
  return (
    <details className="group/editor border-t border-primary/15 py-3">
      <summary className="flex cursor-pointer list-none items-center gap-3 text-sm font-medium">
        <MapPin size={18} className="shrink-0 text-[#784e75]" />{" "}
        <span className="min-w-0 flex-1 break-words">
          {item ? (
            <>
              {item.label}{" "}
              <span className="block break-words font-normal text-text/75">
                {item.address}, {item.city}, {item.district} {item.postal_code}
              </span>
            </>
          ) : (
            "Add delivery address"
          )}
        </span>
        {item ? (
          <ChevronDown size={16} className="group-open/editor:rotate-180" />
        ) : (
          <Plus size={17} className="group-open/editor:rotate-45" />
        )}
      </summary>
      <form action={manageAddress} className="mt-3 grid gap-3 text-sm">
        <input type="hidden" name="address_id" value={item?.id ?? ""} />
        <input type="hidden" name="userId" value={userId} />
        {(
          [
            ["label", "Label (Home, Office…)", 60],
            ["address", "Street address", 500],
            ["city", "City", 120],
            ["district", "District", 120],
            ["postal_code", "Postal code", 20],
          ] as const
        ).map(([key, label, max]) => (
          <label key={key}>
            {label}
            <input className={input} required name={key} maxLength={max} defaultValue={item?.[key]} />
          </label>
        ))}
        <label>
          Delivery area
          <select className={input} name="delivery_zone" defaultValue={item?.delivery_zone}>
            <option value="inside">Inside Dhaka</option>
            <option value="outside">Outside Dhaka</option>
          </select>
        </label>
        <LoadingButton loadingText="Saving…" className={button}>
          Save address
        </LoadingButton>
        {item && (
          <details>
            <summary className="cursor-pointer text-red-700">Remove address</summary>
            <button name="operation" value="delete" formNoValidate className="mt-2 text-red-700 underline">
              Confirm removal
            </button>
          </details>
        )}
      </form>
    </details>
  );
}
export default function AddressBook({ details }: { details: Details }) {
  return (
    <section id="addresses" className="scroll-mt-24 rounded-2xl border border-primary/15 bg-white p-5">
      <h2 className="font-serif text-xl">Checkout details</h2>
      <details className="group my-4 text-sm">
        <summary className="flex cursor-pointer list-none items-center gap-3 font-medium">
          <UserRound size={18} className="text-[#784e75]" />
          <span className="flex-1">Edit contact details</span>
          <ChevronDown size={16} className="group-open:rotate-180" />
        </summary>
        <form action={saveContact} className="mt-3 grid gap-3">
          {(
            [
              ["first_name", "First name"],
              ["last_name", "Last name"],
              ["phone", "Contact phone"],
            ] as const
          ).map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                className={input}
                type={key === "phone" ? "tel" : "text"}
                required
                maxLength={key === "phone" ? 25 : 80}
                name={key}
                defaultValue={details.contact[key]}
              />
            </label>
          ))}
          <LoadingButton className={button} loadingText="Saving…">
            Save details
          </LoadingButton>
        </form>
      </details>
      {details.addressError ? (
        <p role="alert" className="text-sm">
          Saved addresses are temporarily unavailable.
        </p>
      ) : (
        <>
          {details.addresses.map((item) => (
            <AddressEditor key={item.id} item={item} userId={details.userId} />
          ))}
          <AddressEditor userId={details.userId} />
        </>
      )}
    </section>
  );
}
