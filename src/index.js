'use strict';

const ensureFirstAdmin = require('../studio/first-admin');

module.exports = {
  /**
   * An asynchronous register function that runs before
   * your application is initialized.
   *
   * This gives you an opportunity to extend code.
   */
  register(/*{ strapi }*/) {},

  /**
   * An asynchronous bootstrap function that runs before
   * your application gets started.
   *
   * This gives you an opportunity to set up your data model,
   * run jobs, or perform some special logic.
   */
  async bootstrap({ strapi }) {
    // CMO Studio: create the first admin from ADMIN_EMAIL and ADMIN_PASSWORD before Strapi listens (studio/first-admin.js).
    await ensureFirstAdmin(strapi);
  },
};
