import type { Schema, Struct } from '@strapi/strapi';

export interface ProjectDeliverable extends Struct.ComponentSchema {
  collectionName: 'components_project_deliverables';
  info: {
    description: 'One line of the numbered deliverables list.';
    displayName: 'Deliverable';
    icon: 'check';
  };
  attributes: {
    text: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 120;
      }>;
  };
}

export interface ProjectGalleryItem extends Struct.ComponentSchema {
  collectionName: 'components_project_gallery_items';
  info: {
    description: 'Case-study image with caption. Items 1-2 sit side by side, item 3 is full width (and so on).';
    displayName: 'Gallery item';
    icon: 'picture';
  };
  attributes: {
    caption: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 160;
      }>;
    image: Schema.Attribute.Media<'images'> & Schema.Attribute.Required;
  };
}

export interface ProjectMetric extends Struct.ComponentSchema {
  collectionName: 'components_project_metrics';
  info: {
    description: 'Outcome figure, e.g. "+64%" / "Wholesale orders".';
    displayName: 'Metric';
    icon: 'chartBubble';
  };
  attributes: {
    label: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 60;
      }>;
    value: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 20;
      }>;
  };
}

declare module '@strapi/strapi' {
  export namespace Public {
    export interface ComponentSchemas {
      'project.deliverable': ProjectDeliverable;
      'project.gallery-item': ProjectGalleryItem;
      'project.metric': ProjectMetric;
    }
  }
}
