// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
const { nativeImage } = require('electron');
module.exports = {
  create(filename, { template = false } = {}) {
    const image = nativeImage.createFromPath(filename);
    if (!image.isEmpty()) {
      if (template && process.platform === 'darwin' && typeof image.setTemplateImage === 'function') {
        image.setTemplateImage(true);
      }
      return image;
    }
    return nativeImage.createEmpty();
  }
};
