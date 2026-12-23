import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { WorkerProfile } from "@/lib/admin/types";
import {
  AVAILABILITY_LABELS,
  PROFESSIONS,
  type WorkerAvailability,
} from "@/lib/worker/professions";

const profileFields = [
  { name: "profession", label: "Profession", placeholder: "e.g. Electrician", maxLength: 100 },
  { name: "employeeId", label: "Employee ID", placeholder: "e.g. MW-001", maxLength: 64 },
  { name: "contactNumber", label: "Contact Number", placeholder: "e.g. +91 98765 43210", maxLength: 40 },
  { name: "maintenanceUnit", label: "Maintenance Unit", placeholder: "e.g. Electrical Maintenance", maxLength: 120 },
] as const;

export function WorkerProfileFields({
  prefix,
  profile,
  onChange,
  supportsDispatch = true,
}: {
  prefix: string;
  profile: WorkerProfile;
  onChange: (profile: WorkerProfile) => void;
  supportsDispatch?: boolean;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {profileFields.map(({ name, label, placeholder, maxLength }) => (
        <Field key={name} id={`${prefix}-${name}`} label={label}>
          <Input
            id={`${prefix}-${name}`}
            placeholder={placeholder}
            value={profile[name] ?? ""}
            onChange={(event) => onChange({ ...profile, [name]: event.target.value })}
            list={name === "profession" ? `${prefix}-professions` : undefined}
            type={name === "contactNumber" ? "tel" : "text"}
            maxLength={maxLength}
          />
        </Field>
      ))}
      <datalist id={`${prefix}-professions`}>
        {PROFESSIONS.map((profession) => (
          <option key={profession} value={profession} />
        ))}
      </datalist>
      <Field id={`${prefix}-availability`} label="Availability">
        <select
          id={`${prefix}-availability`}
          value={profile.workerAvailability ?? "AVAILABLE"}
          onChange={(event) =>
            onChange({
              ...profile,
              workerAvailability: event.target.value as WorkerAvailability,
            })
          }
          className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
        >
          {Object.entries(AVAILABILITY_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      {supportsDispatch && (
        <label className="flex items-start gap-2 text-sm sm:col-span-2">
          <input
            type="checkbox"
            className="mt-1"
            checked={profile.maintenanceCoordinator ?? false}
            onChange={(event) =>
              onChange({ ...profile, maintenanceCoordinator: event.target.checked })
            }
          />
          <span>
            Maintenance coordinator
            <span className="text-muted-foreground block text-xs">
              Grants access to maintenance dispatch and management tools for workers, classrooms, and assets.
            </span>
          </span>
        </label>
      )}
    </div>
  );
}
