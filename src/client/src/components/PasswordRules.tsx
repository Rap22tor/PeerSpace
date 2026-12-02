import {
  getPasswordStrength,
  passwordRules,
} from "../validation/auth";
import { CheckIcon, CircleIcon } from "./icons";

interface PasswordRulesProps {
  id: string;
  password: string;
}

export function PasswordRules({ id, password }: PasswordRulesProps) {
  const strength = getPasswordStrength(password);

  return (
    <div id={id} className="mt-2.5">
      <ul className="flex flex-col gap-1">
        {passwordRules.map((rule) => {
          const met = rule.test(password);
          return (
            <li
              key={rule.id}
              className={`flex items-center gap-1.5 text-small ${met ? "text-fg [&>svg]:text-accent" : "text-muted"}`}
            >
              {met ? <CheckIcon /> : <CircleIcon />}
              <span className="sr-only">{met ? "Met: " : "Not met: "}</span>
              {rule.label}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
