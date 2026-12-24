import { z } from "zod";
import { EmailTemplate } from "../../models/index.js";
import { crudRouter } from "../crud.js";

const schema = z.object({
  name: z.string().trim().min(1).max(120),
  subject: z.string().max(500).default(""),
  body: z.string().min(1).max(50000),
  category: z.string().max(40).default("general"),
});

export default crudRouter(EmailTemplate, {
  label: "Template",
  createSchema: schema,
  sort: { updatedAt: -1 },
  beforeCreate: (req, body) => ({ ...body, createdBy: req.user.id }),
});
