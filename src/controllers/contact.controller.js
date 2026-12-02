import * as contactService from "../services/contact.service.js";

export function createContactController(service = contactService) {
  return {
    async submit(req, res) {
      const result = await service.submitContactMessage(req.body, {
        ip: req.ip || req.socket?.remoteAddress || "",
        userAgent: req.get("user-agent") || "",
      });

      res.status(201).json({
        ok: true,
        message: "Thank you! Your message has been sent successfully.",
        ...(result.ignored ? {} : { id: result.message.id }),
      });
    },

    async list(req, res) {
      const status = req.query.status ? String(req.query.status) : "all";
      const search = req.query.search ? String(req.query.search) : "";
      const messages = await service.listContactMessages({ status, search });
      res.status(200).json({ ok: true, messages });
    },

    async updateStatus(req, res) {
      const message = await service.updateContactMessageStatus(
        req.params.id,
        req.body.status
      );
      res.status(200).json({ ok: true, message });
    },

    async remove(req, res) {
      const result = await service.deleteContactMessage(req.params.id);
      res.status(200).json({ ok: true, ...result });
    },
  };
}

export const contactController = createContactController();
