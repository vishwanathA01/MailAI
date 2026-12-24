import { z } from "zod";
import { asyncHandler as h } from "../../utils/asyncHandler.js";
import { authorize } from "../../middleware/authorize.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { Contact, Email } from "../../models/index.js";
import { ApiError } from "../../utils/ApiError.js";
import { escapeRegex } from "../../utils/email.js";
import { crudRouter } from "../crud.js";

const contactSchema = z.object({
  name: z.string().trim().max(120).default(""),
  email: z.string().trim().toLowerCase().email(),
  company: z.string().trim().max(120).default(""),
  phone: z.string().trim().max(40).default(""),
  title: z.string().trim().max(120).default(""),
  tags: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
  notes: z.string().max(5000).default(""),
  unsubscribed: z.boolean().optional(),
});

const router = crudRouter(Contact, {
  label: "Contact",
  createSchema: contactSchema,
  updateSchema: contactSchema.partial(),
  sort: { lastContactedAt: -1, createdAt: -1 },
  buildFilter: (req) => {
    const filter = {};
    if (req.query.q) {
      const rx = new RegExp(escapeRegex(req.query.q), "i");
      filter.$or = [{ name: rx }, { email: rx }, { company: rx }];
    }
    if (req.query.tag) filter.tags = req.query.tag;
    return filter;
  },
});

router.get(
  "/meta/tags",
  h(async (req, res) => res.json({ success: true, data: (await Contact.distinct("tags", req.scoped())).sort() }))
);

router.post(
  "/import",
  authorize("member"),
  validateRequest({ body: z.object({ contacts: z.array(contactSchema).min(1).max(1000) }) }),
  h(async (req, res) => {
    const ops = req.body.contacts.map((c) => ({
      updateOne: { filter: req.scoped({ email: c.email }), update: { $set: { ...c, organizationId: req.tenant.organizationId } }, upsert: true },
    }));
    const result = await Contact.bulkWrite(ops, { ordered: false });
    res.json({ success: true, data: { upserted: result.upsertedCount, updated: result.modifiedCount } });
  })
);

router.get(
  "/:id/emails",
  h(async (req, res) => {
    const contact = await Contact.findOne(req.scopedId(req.params.id)).lean();
    if (!contact) throw ApiError.notFound("Contact not found");
    const emails = await Email.find(req.scoped({ $or: [{ "from.email": contact.email }, { "to.email": contact.email }], folder: { $ne: "trash" } }))
      .select("-bodyHtml -bodyText")
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json({ success: true, data: emails });
  })
);

export default router;
