import { z } from "zod";

export const parseId = (value) =>
  z.coerce.number().int().positive().parse(value);
