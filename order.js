/* Objednávkový formulář. Odesílá se do Google Apps Scriptu (viz apps-script/objednavka.gs). */
let ORDER_ENDPOINT = "https://script.google.com/macros/s/AKfycbz8fMlL5gB3ALq0l0gA6DikiS_SEOUp5nYZbTJEZSR6J6gLvQQozkaq5pQWqs_Yc0hA/exec"; // nasazená webová aplikace (Google Apps Script)

const orderForm = document.getElementById("order-form");
const orderStatus = document.getElementById("order-status");
const orderButton = orderForm.querySelector("button[type=submit]");

const FALLBACK_CONTACT = 'Zavolejte prosím na <a href="tel:+420702870350">+420 702 870 350</a> ' +
    'nebo napište na <a href="mailto:seplycz@gmail.com">seplycz@gmail.com</a>.';

// U opravy a „Nevím“ je popis povinný, jinak by nebylo jasné, co řešit.
function updateMessageRequirement() {
    const service = orderForm.elements.service.value;
    const required = service === "oprava" || service === "nevim";
    orderForm.elements.message.required = required;
    document.getElementById("message-hint").textContent = required ? "(povinné)" : "(nepovinné)";
}

function validateOrder() {
    let firstInvalid = null;
    orderForm.querySelectorAll("input, select, textarea").forEach(field => {
        if (field.type === "text" || field.type === "email" || field.type === "tel" || field.tagName === "TEXTAREA") {
            field.value = field.value.trim();
        }
        const wrapper = field.closest(".choices, .field");
        if (!wrapper) return;
        if (field.type !== "radio" || field.name === "service") {
            wrapper.classList.toggle("invalid", !field.checkValidity());
        }
        if (!field.checkValidity() && !firstInvalid) firstInvalid = field;
    });
    return firstInvalid;
}

orderForm.addEventListener("change", updateMessageRequirement);

orderForm.addEventListener("submit", async event => {
    event.preventDefault();
    orderStatus.textContent = "";

    const invalid = validateOrder();
    if (invalid) {
        orderStatus.textContent = "Zkontrolujte prosím červeně označená pole.";
        invalid.focus();
        return;
    }

    if (!ORDER_ENDPOINT) {
        orderStatus.innerHTML = "Odesílání formuláře zatím není zapnuté. " + FALLBACK_CONTACT;
        return;
    }

    orderButton.disabled = true;
    orderButton.textContent = "Odesílám…";
    try {
        const response = await fetch(ORDER_ENDPOINT, {
            method: "POST",
            body: new URLSearchParams(new FormData(orderForm))
        });
        const result = await response.json();
        if (!result.ok) throw new Error(result.error || "server");

        orderForm.hidden = true;
        document.querySelector(".order-intro").hidden = true;
        const success = document.getElementById("order-success");
        success.hidden = false;
        success.scrollIntoView({ block: "center" });
    } catch (error) {
        orderStatus.innerHTML = "Objednávku se nepodařilo odeslat. " + FALLBACK_CONTACT;
        orderButton.disabled = false;
        orderButton.textContent = "Odeslat objednávku";
    }
});
