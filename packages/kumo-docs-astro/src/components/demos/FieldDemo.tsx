import { Field, Switch } from "@cloudflare/kumo";

/** Wraps a switch with a visible label and helper text. */
export function FieldSwitchDemo() {
  return (
    <Field
      label="Email notifications"
      description="Get an email when someone joins your team."
      controlFirst
    >
      <Switch name="emailNotifications" />
    </Field>
  );
}
