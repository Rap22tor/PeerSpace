import {
  groupCapacitySchema,
  groupDescriptionSchema,
  groupTagsSchema,
  groupTitleSchema,
} from "../../../shared/groupSchemas";
import { firstError } from "./firstError";

export function validateGroupTitle(title: string): string | undefined {
  return firstError(groupTitleSchema, title);
}

export function validateGroupDescription(
  description: string,
): string | undefined {
  return firstError(groupDescriptionSchema, description);
}

export function validateGroupTags(tags: string): string | undefined {
  return firstError(groupTagsSchema, tags);
}

export function validateGroupCapacity(value: string): string | undefined {
  const capacity = value.trim() === "" ? Number.NaN : Number(value);
  return firstError(groupCapacitySchema, capacity);
}
