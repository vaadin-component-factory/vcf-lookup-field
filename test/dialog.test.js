import { expect, fixture, html, nextFrame, oneEvent } from '@open-wc/testing';
import { dialogContent, flush, footerButtons, isShownInDialog, lookupFixture, openDialog, OBJECT_ITEMS } from './helpers.js';

describe('vcf-lookup-field: dialog', () => {
  let el;

  beforeEach(async () => {
    el = await fixture(html`<vcf-lookup-field .items="${OBJECT_ITEMS}"></vcf-lookup-field>`);
    await flush();
  });

  describe('opening', () => {
    it('opens when the search button is clicked', async () => {
      expect(el._dialog.opened).to.be.not.ok;

      await openDialog(el);

      expect(el._dialog.opened).to.be.true;
    });

    it('shows the filter, grid and selected element in the dialog through slots', async () => {
      await openDialog(el);

      expect(dialogContent(el)).to.exist;
      expect(isShownInDialog(el, el._filter)).to.be.true;
      expect(isShownInDialog(el, el._grod)).to.be.true;
      expect(isShownInDialog(el, el._selected)).to.be.true;
    });

    it('keeps the configured minimum dialog width when the field has a theme', async () => {
      el.style.setProperty('--vcf-lookup-field-dialog-min-width', '507px');
      el.theme = 'integrated';
      await openDialog(el);

      const overlay = el._dialog.shadowRoot.querySelector('vaadin-dialog-overlay');
      expect(getComputedStyle(overlay.shadowRoot.querySelector('[part="overlay"]')).minWidth).to.equal('507px');
    });

    ['backdrop', 'overlay', 'header', 'title', 'header-content', 'content', 'footer'].forEach(part => {
      it(`exposes the dialog ${part} to page styles as dialog-${part}`, async () => {
        const style = document.createElement('style');
        style.textContent = `vcf-lookup-field::part(dialog-${part}) { min-width: 321px; }`;
        document.head.appendChild(style);
        try {
          await openDialog(el);
          const element = el._dialog.shadowRoot
            .querySelector('vaadin-dialog-overlay')
            .shadowRoot.querySelector(`[part="${part}"]`);

          expect(getComputedStyle(element).minWidth).to.equal('321px');
        } finally {
          style.remove();
        }
      });
    });

    it('lets page styles for vaadin-button reach the default buttons', async () => {
      const style = document.createElement('style');
      style.textContent = `
        vaadin-button[theme~='primary'] { min-width: 321px; }
        vaadin-button::part(label) { text-decoration: underline; }
      `;
      document.head.appendChild(style);
      try {
        await openDialog(el);
        const { select } = footerButtons(el);
        const label = select.shadowRoot.querySelector('[part="label"]');

        expect(getComputedStyle(select).minWidth).to.equal('321px');
        expect(getComputedStyle(label).textDecorationLine).to.equal('underline');
      } finally {
        style.remove();
      }
    });

    it('renders the footer buttons with the i18n labels', async () => {
      await openDialog(el);
      const { create, cancel, select } = footerButtons(el);

      expect(create.textContent.trim()).to.equal('Create new');
      expect(cancel.textContent.trim()).to.equal('Cancel');
      expect(select.textContent.trim()).to.equal('Select');
    });

    it('keeps the default texts that a partial i18n object leaves out', async () => {
      el.i18n = { select: 'Choose' };
      el.createhidden = false;
      await openDialog(el);
      const { create, cancel, select } = footerButtons(el);

      expect(select.textContent.trim()).to.equal('Choose');
      expect(cancel.textContent.trim()).to.equal('Cancel');
      expect(create.textContent.trim()).to.equal('Create new');
      expect(el._filter.label).to.equal('Search');
      expect(el._searchButton.getAttribute('aria-label')).to.equal('Click to open the search dialog');
    });

    it('hides the create button while createhidden is set', async () => {
      await openDialog(el);
      const { create } = footerButtons(el);
      expect(create.hasAttribute('hidden')).to.be.true;

      el.createhidden = false;
      await nextFrame();
      expect(create.hasAttribute('hidden')).to.be.false;
    });

    it('seeds the grid filter from the text typed into the field', async () => {
      el._field.inputElement.value = 'berry';

      await openDialog(el);

      expect(el._filterdata).to.equal('berry');
      expect(el._grod.items).to.deep.equal([OBJECT_ITEMS[3]]);
    });

    it('preselects the grid row matching the field selection', async () => {
      el._field.selectedItem = OBJECT_ITEMS[1];
      await nextFrame();

      await openDialog(el);

      expect(el._grod.selectedItems).to.deep.equal([OBJECT_ITEMS[1]]);
      expect(el._grodSelectedItem).to.deep.equal(OBJECT_ITEMS[1]);
      expect(el.programselectdisabled).to.be.false;
      expect(el.selectdisabled).to.be.false;
    });

    it('leaves the grid unselected and Select disabled when the field is empty', async () => {
      await openDialog(el);

      expect(el._grod.selectedItems).to.deep.equal([]);
      expect(el.programselectdisabled).to.be.true;
      expect(el.selectdisabled).to.be.true;
    });

    it('replaces a stale grid selection with the field selection in multi-select mode', async () => {
      el.multiSelect = true;
      el._field.selectedItem = OBJECT_ITEMS[1];
      el._grod.selectedItems = [OBJECT_ITEMS[0], OBJECT_ITEMS[2]];
      await nextFrame();

      await openDialog(el);

      expect(el._grod.selectedItems).to.deep.equal([OBJECT_ITEMS[1]]);
    });

    it('asks the server connector to seed the dialog when one is present', async () => {
      const calls = [];
      el._filterdata = 'pre-set';
      el.$server = {
        copyFieldValueToGrid: () => calls.push('copyFieldValueToGrid'),
        filterGrid: value => calls.push(`filterGrid:${value}`)
      };

      await openDialog(el);

      expect(calls).to.deep.equal(['copyFieldValueToGrid', 'filterGrid:pre-set']);
    });

    it('does not open when the field was created disabled', async () => {
      const disabledField = await fixture(html`<vcf-lookup-field disabled></vcf-lookup-field>`);
      await flush();

      disabledField._searchButton.click();
      await flush();

      expect(disabledField._dialog.opened).to.be.not.ok;
    });

    it('does not open when the field was created readonly', async () => {
      const readonlyField = await fixture(html`<vcf-lookup-field readonly></vcf-lookup-field>`);
      await flush();

      readonlyField._searchButton.click();
      await flush();

      expect(readonlyField._dialog.opened).to.be.not.ok;
    });
  });

  describe('closing', () => {
    it('closes when Cancel is clicked', async () => {
      await openDialog(el);

      footerButtons(el).cancel.click();
      await flush();

      expect(el._dialog.opened).to.be.false;
    });

    it('keeps the field selection untouched when cancelled', async () => {
      el._field.selectedItem = OBJECT_ITEMS[0];
      await openDialog(el);
      el.__onSelectItem({ detail: { value: OBJECT_ITEMS[2] } });

      footerButtons(el).cancel.click();
      await flush();

      expect(el._field.selectedItem).to.deep.equal(OBJECT_ITEMS[0]);
    });
  });

  describe('selecting', () => {
    it('is disabled until a row is selected', async () => {
      await openDialog(el);
      const { select } = footerButtons(el);
      expect(select.disabled).to.be.true;

      el.__onSelectChanged({ detail: { value: [OBJECT_ITEMS[1]] } });
      await nextFrame();

      expect(select.disabled).to.be.false;
    });

    it('copies the grid selection into the field and closes the dialog', async () => {
      await openDialog(el);
      el.__onSelectChanged({ detail: { value: [OBJECT_ITEMS[2]] } });
      await nextFrame();

      footerButtons(el).select.click();
      await flush();

      expect(el._field.selectedItem).to.deep.equal(OBJECT_ITEMS[2]);
      expect(el._dialog.opened).to.be.false;
    });

    it('takes the first row when several are selected', async () => {
      await openDialog(el);
      el.__onSelectChanged({ detail: { value: [OBJECT_ITEMS[1], OBJECT_ITEMS[3]] } });
      await nextFrame();

      el.__select();
      await flush();

      expect(el._field.selectedItem).to.deep.equal(OBJECT_ITEMS[1]);
    });

    it('notifies instead of closing when nothing is selected', async () => {
      await openDialog(el);

      el.__select();
      await flush();

      expect(el.$.notification.opened).to.be.true;
      expect(el._dialog.opened).to.be.true;
      el.$.notification.opened = false;
    });

    it('shows the i18n empty-selection message in the notification', async () => {
      const i18n = { emptyselection: 'Nothing picked!' };
      const custom = await fixture(html`<vcf-lookup-field .i18n="${i18n}"></vcf-lookup-field>`);
      await flush();

      custom.__select();
      await flush();

      const card = document.querySelector('vaadin-notification-card');
      expect(card.textContent).to.contain('Nothing picked!');
      custom.$.notification.opened = false;
    });

    it('delegates to the server connector when one is present', async () => {
      let called = 0;
      el.$server = {
        copyFieldValueToGrid: () => {},
        filterGrid: () => {},
        copyFieldValueFromGrid: () => (called += 1)
      };
      await openDialog(el);

      el.__select();

      expect(called).to.equal(1);
      expect(el._dialog.opened).to.be.true;
    });
  });

  /**
   * Regression tests for https://github.com/vaadin-component-factory/vcf-lookup-field/issues/40
   *
   * Picking a row in the dialog is the user committing a value, just like
   * picking an option in the combo box, so it has to validate the field and
   * fire a bubbling `change` the same way.
   */
  describe('committing a pick', () => {
    async function pick(item) {
      await openDialog(el);
      el.__onSelectChanged({ detail: { value: [item] } });
      await nextFrame();
      footerButtons(el).select.click();
      await flush();
    }

    function recordEvents(target, type) {
      const events = [];
      target.addEventListener(type, e => events.push(e));
      return events;
    }

    it('clears an error shown before the pick', async () => {
      el.required = true;
      el.errorMessage = 'Please pick a fruit';
      await nextFrame();
      el.validate();
      await flush();
      expect(el.invalid).to.be.true;

      await pick(OBJECT_ITEMS[1]);

      expect(el._field.invalid).to.be.false;
      expect(el.invalid).to.be.false;
    });

    it('fires validated from the host', async () => {
      el.required = true;
      await nextFrame();
      const events = recordEvents(el, 'validated');

      await pick(OBJECT_ITEMS[1]);

      expect(events).to.have.lengthOf(1);
      expect(events[0].detail.valid).to.be.true;
    });

    it('fires a bubbling change once', async () => {
      const events = recordEvents(document.body, 'change');

      await pick(OBJECT_ITEMS[1]);
      // Leaving the field afterwards must not report the same commit again.
      el._field.focus();
      el._field.blur();
      await flush();

      expect(events).to.have.lengthOf(1);
      expect(events[0].target).to.equal(el._field);
      expect(events[0].bubbles).to.be.true;
    });

    it('does not fire change when the same item is picked again', async () => {
      await pick(OBJECT_ITEMS[1]);
      const events = recordEvents(el, 'change');

      await pick(OBJECT_ITEMS[1]);

      expect(events).to.have.lengthOf(0);
    });

    it('does not validate under manual validation', async () => {
      el.required = true;
      el.manualValidation = true;
      el.invalid = true;
      await nextFrame();
      const events = recordEvents(el, 'change');

      await pick(OBJECT_ITEMS[1]);

      expect(el.invalid).to.be.true;
      expect(events).to.have.lengthOf(1);
    });
  });

  describe('creating', () => {
    it('fires vcf-lookup-field-create-item-event when Create is clicked', async () => {
      el.createhidden = false;
      await openDialog(el);

      setTimeout(() => footerButtons(el).create.click());
      const event = await oneEvent(el, 'vcf-lookup-field-create-item-event');

      expect(event).to.exist;
    });

    it('fires a bubbling create-item event with the filter text', async () => {
      el.createhidden = false;
      await openDialog(el);
      el._filter.value = 'Kiwi';

      const container = el.parentElement;
      setTimeout(() => footerButtons(el).create.click());
      const event = await oneEvent(container, 'create-item');

      expect(event.target).to.equal(el);
      expect(event.detail).to.deep.equal({ filter: 'Kiwi' });
    });

    it('passes the same filter text to vcf-lookup-field-create-item-event', async () => {
      el.createhidden = false;
      await openDialog(el);
      el._filter.value = 'Kiwi';

      setTimeout(() => footerButtons(el).create.click());
      const event = await oneEvent(el, 'vcf-lookup-field-create-item-event');

      expect(event.detail).to.deep.equal({ filter: 'Kiwi' });
    });

    it('leaves the dialog open after creating', async () => {
      el.createhidden = false;
      await openDialog(el);

      footerButtons(el).create.click();
      await flush();

      expect(el._dialog.opened).to.be.true;
    });
  });
});
