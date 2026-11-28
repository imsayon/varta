(() => {
  "use strict";

  const $ = (selector, root) => (root || document).querySelector(selector);
  const $$ = (selector, root) => [...(root || document).querySelectorAll(selector)];
  const body = document.body;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const setText = (element, value) => {
    if (element) element.textContent = String(value);
  };
  let motionPaused = reducedMotion || body.classList.contains("grand-motion-off");
  let scrollFrame = 0;

  const motionToggle = $("#motionToggle");
  function syncMotionControl() {
    if (!motionToggle) return;
    motionToggle.setAttribute("aria-pressed", String(motionPaused));
    motionToggle.title = motionPaused ? "Resume ambient motion" : "Pause ambient motion";
    setText($(".hide-mobile", motionToggle), motionPaused ? "Motion off" : "Motion");
  }
  motionToggle?.addEventListener("click", () => {
    if (reducedMotion) return;
    motionPaused = !motionPaused;
    body.classList.toggle("grand-motion-off", motionPaused);
    try {
      localStorage.setItem("varta-landing-motion", motionPaused ? "paused" : "playing");
    } catch {}
    syncMotionControl();
    startCanvasMotion();
  });
  syncMotionControl();

  const overlay = $("#commandOverlay");
  const openButton = $("#cmdOpen");
  const closeButton = $("#cmdClose");
  const helpButton = $("#helpOpen");
  const commandInput = $("#commandInput");
  let previousFocus = null;
  function openMenu() {
    if (!overlay) return;
    previousFocus = document.activeElement;
    overlay.classList.add("open");
    openButton?.setAttribute("aria-expanded", "true");
    helpButton?.setAttribute("aria-expanded", "true");
    commandInput?.focus();
  }
  function closeMenu() {
    if (!overlay) return;
    overlay.classList.remove("open");
    openButton?.setAttribute("aria-expanded", "false");
    helpButton?.setAttribute("aria-expanded", "false");
    if (previousFocus instanceof HTMLElement) previousFocus.focus();
  }
  openButton?.addEventListener("click", openMenu);
  helpButton?.addEventListener("click", openMenu);
  closeButton?.addEventListener("click", closeMenu);
  overlay?.addEventListener("click", (event) => {
    if (event.target === overlay || event.target.closest?.("a")) closeMenu();
  });
  commandInput?.addEventListener("input", () => {
    const query = commandInput.value.trim().toLocaleLowerCase();
    $$(".menu-group", overlay).forEach((group) => {
      const links = $$("a", group);
      links.forEach((link) => {
        link.hidden = !link.textContent.toLocaleLowerCase().includes(query);
      });
      group.hidden = links.every((link) => link.hidden);
    });
    const empty = $("#emptyMenu");
    if (empty) empty.hidden = $$(".menu-group:not([hidden])", overlay).length > 0;
  });
  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      if (overlay?.classList.contains("open")) closeMenu();
      else openMenu();
    } else if (event.key === "Escape" && overlay?.classList.contains("open")) {
      closeMenu();
    } else if (event.key === "Enter" && document.activeElement === commandInput) {
      const firstMatch = $("#commandResults a:not([hidden])");
      if (firstMatch) firstMatch.click();
    } else if (event.key === "Tab" && overlay?.classList.contains("open")) {
      const focusable = $$('a[href]:not([hidden]), button:not([disabled]), input:not([disabled])', overlay);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  const chapters = $$("main [data-chapter]");
  const chapterIndicator = $("#chapterIndicator");
  if ("IntersectionObserver" in window) {
    const chapterObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        setText(chapterIndicator, entry.target.dataset.chapter || "");
        $$(".header-links a").forEach((link) => {
          if (link.hash === "#" + entry.target.id) link.setAttribute("aria-current", "location");
          else link.removeAttribute("aria-current");
        });
      });
    }, { rootMargin: "-25% 0px -62% 0px" });
    chapters.forEach((chapter) => chapterObserver.observe(chapter));
  }

  const journey = $("#how-it-works");
  const storyContent = [
    { eyebrow: "01 / SEND THE UPDATE", title: "Your app starts the conversation.", body: "Send an event and its message values from the workspace your team controls." },
    { eyebrow: "02 / SAVE AND ROUTE", title: "Varta checks access and preferences.", body: "The request is accepted before downstream delivery. Workspace rules and customer choices determine its route." },
    { eyebrow: "03 / DELIVER BY CHANNEL", title: "Each channel works independently.", body: "Email, in-app, and webhook deliveries progress separately, with retries for eligible failures." },
    { eyebrow: "04 / FIND THE RECORD", title: "Support can inspect what is known.", body: "Review actual attempts and provider responses. A provider response does not prove a customer opened the message." },
  ];
  let storyStep = -1;
  function updateStory(index) {
    const step = clamp(index, 0, storyContent.length - 1);
    if (step === storyStep) return;
    storyStep = step;
    const item = storyContent[storyStep];
    setText($("#journeyNumber"), String(storyStep + 1).padStart(2, "0"));
    setText($("#storyEyebrow"), item.eyebrow);
    setText($("#storyTitle"), item.title);
    setText($("#storyBody"), item.body);
    $$("#journeyDots button").forEach((button, buttonIndex) => {
      button.classList.toggle("active", buttonIndex === storyStep);
      button.setAttribute("aria-pressed", String(buttonIndex === storyStep));
    });
    $$(".system-node").forEach((node, nodeIndex) => node.classList.toggle("on", nodeIndex <= storyStep + 1));
    [$("#journeyPathA"), $("#journeyPathB"), $("#journeyPathC")].forEach((path, pathIndex) => {
      if (path) path.style.strokeDashoffset = pathIndex < storyStep ? "0" : "1000";
    });
    setText($("#storyProgressText"), "STEP " + String(storyStep + 1).padStart(2, "0") + " / 04");
  }
  $$("#journeyDots button").forEach((button, index) => {
    button.setAttribute("aria-pressed", String(index === 0));
    button.addEventListener("click", () => {
      if (!journey) return;
      const span = journey.offsetHeight - window.innerHeight;
      if (span <= window.innerHeight * 0.25 || reducedMotion || window.innerWidth <= 1120) {
        updateStory(index);
        return;
      }
      const target = journey.offsetTop + span * index / (storyContent.length - 1);
      window.scrollTo({ top: target, behavior: reducedMotion ? "auto" : "smooth" });
    });
  });
  updateStory(0);

  const featureCopy = {
    orders: ["Where’s my ", "order?", "Send tracking details where customers can find them, then check the delivery record if support needs context.", "See the channels", "#channels"],
    welcome: ["Where do I ", "start?", "Give new customers a clear first step in a message they can revisit by email or in your app.", "Write a message", "#composer"],
    billing: ["Did my payment ", "go through?", "Route a payment reminder according to your rules and the channels each customer allows.", "Explore routing", "#rulebook"],
  };
  $$("[data-occasion]").forEach((button) => button.addEventListener("click", () => {
    const copy = featureCopy[button.dataset.occasion];
    if (!copy) return;
    const emphasis = document.createElement("i");
    emphasis.textContent = copy[1];
    $(".friction-motto")?.replaceChildren(copy[0], emphasis, "”");
    setText($("#occasionCopy"), copy[2]);
    const action = $(".occasion-link");
    if (action) {
      action.textContent = copy[3] + " ↗";
      action.href = copy[4];
    }
    $$("[data-occasion]").forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
  }));

  const frictionCopy = {
    routing:
      "Set a rule for each audience. Customers who opt out of a channel stay opted out.",
    queues:
      "Once Varta accepts an update, it can pick up the work after an interruption.",
    retries:
      "Varta can try again after a temporary outage. You can see each attempt.",
    channels:
      "One order update can reach the customer by email and in your app, and notify the warehouse.",
    evidence:
      "Look up the order in delivery history to see which service responded and when.",
  };
  $$("[data-friction]").forEach((btn) => {
    const update = () => {
      setText($("#frictionCaption"), frictionCopy[btn.dataset.friction] || "");
    };
    btn.addEventListener("pointerenter", update);
    btn.addEventListener("focus", update);
    btn.addEventListener("click", update);
  });

  const tiers = {
    pro: { channels: ["EMAIL", "IN_APP"], match: 1, json: { logic: "AND", conditions: [{ field: "subscriber.attributes.plan", op: "eq", value: "pro" }], channels: ["EMAIL", "IN_APP"] } },
    trial: { channels: ["EMAIL"], match: 2, json: { logic: "AND", conditions: [{ field: "subscriber.attributes.plan", op: "eq", value: "trial" }], channels: ["EMAIL"] } },
    free: { channels: ["IN_APP"], match: 3, json: { logic: "AND", conditions: [], channels: ["IN_APP"] } },
  };
  function selectTier(tier) {
    const rule = tiers[tier] || tiers.pro;
    $$("[data-tier]").forEach((button) => {
      const active = button.dataset.tier === tier;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    const inputCode = $("#ruleInputCode");
    if (inputCode) inputCode.textContent = JSON.stringify({
      event: "user.payment_failed",
      subscriber: { plan: tier, channelOptOuts: $("#muteEmail")?.checked ? ["EMAIL"] : [] },
    }, null, 2);
    const ruleCode = $("#rulesJson");
    if (ruleCode) ruleCode.textContent = JSON.stringify(rule.json, null, 2);
    [1, 2, 3].forEach((number) => {
      const decision = $("#ruleDecision" + number);
      decision?.classList.toggle("matched", rule.match === number);
      setText($("#ruleDecision" + number + "Status"), rule.match === number ? "MATCHED" : "NOT MATCHED");
    });
    const selected = rule.channels.filter((channel) => channel !== "EMAIL" || !$("#muteEmail")?.checked);
    const names = selected.map((channel) => channel === "EMAIL" ? "Email" : "In-app");
    const summary = $("#routeSummary");
    if (summary) summary.textContent = names.length ? "This rule selects " + names.join(" and ") + "." : "The subscriber opted out of email, so this reminder would be skipped.";
    $(".reminder-preview")?.classList.toggle("muted", !names.length);
    const output = $("#resolvedChannels");
    if (output) {
      const items = names.length ? names.map((name) => {
        const item = document.createElement("span");
        item.textContent = "✓ " + name;
        return item;
      }) : [Object.assign(document.createElement("span"), { textContent: "Skipped" })];
      output.replaceChildren(...items);
    }
  }
  $$("[data-tier]").forEach((button) => button.addEventListener("click", () => selectTier(button.dataset.tier)));
  $("#muteEmail")?.addEventListener("change", () => selectTier($('[data-tier][aria-pressed="true"]')?.dataset.tier || "pro"));
  selectTier("pro");

  const nodeFacts = {
    trigger: { index: "01", title: "Accept request", desc: "Varta checks workspace access, validates the request, and records accepted work before downstream delivery.", fields: [["Input", "Workspace notification request"], ["Acceptance", "HTTP 202"], ["Next", "Route to eligible channels"]] },
    rule: { index: "02", title: "Choose route", desc: "Workspace rules and subscriber channel preferences determine the eligible destinations.", fields: [["Inputs", "Workspace rules and opt-outs"], ["Order", "Configured rule priority"], ["Result", "Selected channels"]] },
    email: { index: "03", title: "Email attempt", desc: "Varta sends the rendered message through the configured email provider and records the response.", fields: [["Channel", "EMAIL"], ["Response", "Provider result"], ["Retry", "Eligible failures follow policy"]] },
    inapp: { index: "04", title: "In-app message", desc: "Varta stores the notification in the subscriber feed. Read state is separate from storage.", fields: [["Channel", "IN_APP"], ["Storage", "Workspace notification feed"], ["Read state", "Tracked separately"]] },
    webhook: { index: "05", title: "Webhook attempt", desc: "Varta sends a signed request to the configured endpoint and records the response it receives.", fields: [["Channel", "WEBHOOK"], ["Request", "Signed outbound call"], ["Response", "Provider result"]] },
  };
  function selectNode(name) {
    const fact = nodeFacts[name];
    if (!fact) return;
    $$(".wf-node").forEach((button) => {
      const selected = button.dataset.node === name;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    setText($("#nodeIndex"), fact.index);
    setText($("#nodeTitle"), fact.title);
    setText($("#nodeDesc"), fact.desc);
    const details = $("#nodeDetails");
    if (details) {
      details.replaceChildren(...fact.fields.flatMap(([label, value]) => {
        const term = document.createElement("dt");
        term.textContent = label;
        const definition = document.createElement("dd");
        definition.textContent = value;
        return [term, definition];
      }));
    }
  }
  $$(".wf-node[data-node]").forEach((button) => button.addEventListener("click", () => selectNode(button.dataset.node)));
  selectNode("trigger");

  $$("[data-retry]").forEach((button) => button.addEventListener("click", () => {
    const exhausted = button.dataset.retry === "stop";
    $$("[data-retry]").forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
    $("#durability")?.setAttribute("data-outcome", button.dataset.retry);
    setText($("#retryExplanation"), exhausted
      ? "When no attempts remain, Varta records the failure for that channel. Your team can fix the cause and decide whether to resend."
      : "A temporary email outage can be retried while an in-app update remains available.");
  }));

  const traceNotes = {
    accepted: "Acceptance means Varta saved the request for processing. It does not mean a provider delivered it.",
    routed: "Routing applies workspace rules and subscriber preferences to choose eligible channels.",
    attempted: "An attempt shows what happened when Varta contacted a delivery provider.",
    recorded: "The record reports known provider and storage outcomes. Customer receipt or reading may remain unknown.",
  };
  $$("[data-trace-stage]").forEach((button) => button.addEventListener("click", () => {
    $$("[data-trace-stage]").forEach((stage) => {
      const active = stage === button;
      stage.setAttribute("aria-pressed", String(active));
      stage.classList.toggle("active", active);
    });
    setText($("#traceStageNote"), traceNotes[button.dataset.traceStage] || "");
  }));
  const firstTraceStage = $("[data-trace-stage]");
  if (firstTraceStage) setText($("#traceStageNote"), traceNotes[firstTraceStage.dataset.traceStage]);

  const trustFacts = {
    keys: ["AUTHORIZATION / 01", "You decide who can send.", "Workspace-scoped keys carry explicit permissions and can be revoked by an authorized team member."],
    outbox: ["DURABILITY / 02", "Accepted work stays recorded.", "The notification and its delivery work are persisted before downstream queue publication."],
    realtime: ["REALTIME / 03", "In-app updates can catch up.", "Subscribers can retrieve persisted notifications when they reconnect."],
    webhook: ["SECURITY / 04", "Partners can verify the request.", "Varta signs outbound webhooks so a receiving service can validate their origin."],
  };
  $$("[data-trust]").forEach((button) => button.addEventListener("click", () => {
    const fact = trustFacts[button.dataset.trust];
    if (!fact) return;
    $$("[data-trust]").forEach((item) => item.classList.toggle("selected", item === button));
    setText($("#trustKicker"), fact[0]);
    setText($("#trustTitle"), fact[1]);
    setText($("#trustDesc"), fact[2]);
  }));

  const composerDetails = { firstName: "composerName", orderId: "composerOrder", deliveryDate: "composerDate" };
  function readComposerDraft() {
    const values = {};
    Object.keys(composerDetails).forEach((key) => {
      const input = $("#" + composerDetails[key]);
      values[key] = input?.value.trim() || input?.defaultValue || "{{" + key + "}}";
    });
    const render = (value) => value.replace(/{{(firstName|orderId|deliveryDate)}}/g, (_, key) => values[key]);
    return {
      ...values,
      subject: render($("#composerSubject")?.value || ""),
      body: render($("#composerBody")?.value || ""),
    };
  }
  function updateComposer() {
    const draft = readComposerDraft();
    $$("[data-message]").forEach((element) => element.textContent = draft[element.dataset.message] || "");
    $$('[data-var="order"]').forEach((element) => element.textContent = draft.orderId);
  }
  $$("[data-preview]").forEach((link) => {
    link.addEventListener("click", () => {
      const mode = link.dataset.preview;
      if (mode === "email" || mode === "inapp") $(`[data-composer-mode="${mode}"]`)?.click();
    });
  });
  $$(".composer-inputs input, .composer-inputs textarea").forEach((input) => input.addEventListener("input", updateComposer));
  $$("[data-insert]").forEach((button) => button.addEventListener("click", () => {
    const field = $("#composerBody");
    if (!field) return;
    const token = "{{" + button.dataset.insert + "}}";
    if (field.value.length - (field.selectionEnd - field.selectionStart) + token.length <= field.maxLength) {
      field.setRangeText(token, field.selectionStart, field.selectionEnd, "end");
      updateComposer();
    }
    field.focus();
  }));
  $$("[data-composer-mode]").forEach((button) => button.addEventListener("click", () => {
    const mode = button.dataset.composerMode;
    $("#composerApp")?.setAttribute("data-mode", mode);
    $$("[data-composer-mode]").forEach((item) => {
      item.classList.toggle("active", item === button);
      item.setAttribute("aria-pressed", String(item === button));
    });
  }));
  updateComposer();

  const payloadInput = $("#apiPayloadInput");
  const channelSelect = $("#apiChannelSelect");
  const responsePreview = $("#apiResponseBody");
  const commandPreview = $("#apiCommandPreview");
  const draftMessage = $("#apiDraftMessage");
  const continueButton = $("#apiContinue");
  const copyButton = $("#apiCopy");
  const allowedChannels = new Set(["EMAIL", "IN_APP", "WEBHOOK"]);
  function readApiDraft() {
    const payload = JSON.parse(payloadInput.value || "{}");
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new Error("Message values must be a JSON object.");
    const channel = channelSelect.value;
    if (channel && !allowedChannels.has(channel)) throw new Error("Choose a supported channel.");
    return { payload, ...(channel ? { channel } : {}) };
  }
  function shellQuote(value) {
    return "'" + value.replaceAll("'", "'\\''") + "'";
  }
  function commandFor(draft) {
    const configuredOrigin = $('meta[name="varta-api-origin"]')?.content.trim();
    const apiUrl = configuredOrigin ? shellQuote(configuredOrigin) : '"$VARTA_API_URL"';
    const extra = draft.channel ? ',options:{channels:[' + JSON.stringify(draft.channel) + ']}' : "";
    const filter = "{templateId:$template,subscriberExternalId:$subscriber,payload:$payload" + extra + "}";
    const lineBreak = " " + String.fromCharCode(92) + "\n";
    return [
      "jq -nc --arg template \"$VARTA_TEMPLATE_ID\" --arg subscriber \"$VARTA_SUBSCRIBER_EXTERNAL_ID\" --argjson payload " + shellQuote(JSON.stringify(draft.payload)) + " " + shellQuote(filter),
      "| curl --fail-with-body -X POST " + apiUrl + '"/api/v1/workspaces/$VARTA_WORKSPACE_ID/notifications/trigger"',
      '-H "Content-Type: application/json"',
      '-H "X-API-Key: $VARTA_API_KEY"',
      '-H "Idempotency-Key: $(uuidgen)"',
      "-d @-",
    ].join(lineBreak);
  }
  function updateApiDraft() {
    try {
      const draft = readApiDraft();
      responsePreview.textContent = JSON.stringify({
        payload: draft.payload,
        ...(draft.channel ? { options: { channels: [draft.channel] } } : {}),
      }, null, 2);
      commandPreview.textContent = commandFor(draft);
      $("#apiStatusBadge").textContent = "DRAFT READY";
      draftMessage.textContent = "Nothing has been sent. Continue to Studio to choose a workspace, template, and recipient.";
      continueButton.disabled = false;
      copyButton.disabled = false;
      return draft;
    } catch (error) {
      responsePreview.textContent = "{}";
      commandPreview.textContent = "";
      $("#apiStatusBadge").textContent = "CHECK JSON";
      draftMessage.textContent = error instanceof Error ? error.message : "Enter valid message values.";
      continueButton.disabled = true;
      copyButton.disabled = true;
      return null;
    }
  }
  $("#composerToTerminal")?.addEventListener("click", () => {
    const draft = readComposerDraft();
    const body = JSON.stringify(draft, null, 2);
    if (payloadInput.value.trim() !== "{}" && payloadInput.value !== body &&
        !window.confirm("Replace the message values currently in the terminal?")) return;
    payloadInput.value = body;
    updateApiDraft();
    document.location.hash = "integration";
    payloadInput.focus({ preventScroll: true });
  });
  payloadInput?.addEventListener("input", updateApiDraft);
  channelSelect?.addEventListener("change", updateApiDraft);
  copyButton?.addEventListener("click", async () => {
    const draft = updateApiDraft();
    if (!draft) return;
    const command = commandFor(draft);
    try {
      await navigator.clipboard.writeText(command);
    } catch {
      const area = document.createElement("textarea");
      area.value = command;
      area.setAttribute("readonly", "");
      document.body.append(area);
      area.select();
      const copied = document.execCommand("copy");
      area.remove();
      if (!copied) {
        draftMessage.textContent = "Clipboard access is unavailable. Select and copy the command from the preview.";
        return;
      }
    }
    draftMessage.textContent = "Command copied. Add your workspace values and API key in your shell.";
  });
  continueButton?.addEventListener("click", () => {
    const draft = updateApiDraft();
    if (!draft) return;
    try {
      sessionStorage.setItem("varta-studio-draft", JSON.stringify(draft));
      // This page is served as standalone HTML, so it cannot use the Next router.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = "/signup?from=%2Fstudio";
    } catch {
      draftMessage.textContent = "This browser could not save the draft. Copy the message values before continuing.";
    }
  });
  if (payloadInput && channelSelect && responsePreview && commandPreview && draftMessage && continueButton && copyButton) updateApiDraft();

  const revealElements = $$(".reveal");
  if (reducedMotion || !("IntersectionObserver" in window)) {
    revealElements.forEach((element) => element.classList.add("in"));
  } else {
    const revealObserver = new IntersectionObserver((entries, observer) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("in");
      observer.unobserve(entry.target);
    }), { threshold: 0.12, rootMargin: "0px 0px -30px 0px" });
    revealElements.forEach((element) => revealObserver.observe(element));
  }

  const interlude = $("#interlude");
  const pricing = $("#pricing");
  const footer = $(".footer-bottom");
  function updateScroll() {
    scrollFrame = 0;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const progress = maxScroll > 0 ? window.scrollY / maxScroll : 0;
    const progressBar = $("#scrollProgress");
    if (progressBar) progressBar.style.transform = "scaleX(" + progress + ")";
    if (journey) {
      const range = journey.offsetHeight - window.innerHeight;
      if (range > window.innerHeight * 0.25 && !reducedMotion && window.innerWidth > 1120) {
        const local = clamp((window.scrollY - journey.offsetTop) / range, 0, 1);
        updateStory(Math.min(storyContent.length - 1, Math.floor(local * storyContent.length)));
      }
    }
    if (helpButton && pricing && footer) {
      const pricingInView = pricing.getBoundingClientRect().top < window.innerHeight * 0.65;
      const footerBelow = footer.getBoundingClientRect().bottom > 0;
      helpButton.classList.toggle("near-footer", pricingInView && footerBelow && document.activeElement !== helpButton);
    }
    if (interlude && !motionPaused) {
      const rect = interlude.getBoundingClientRect();
      const local = clamp((window.innerHeight - rect.top) / (rect.height + window.innerHeight), 0, 1);
      $("#interludeBandA")?.style.setProperty("--parallax-x", -local * 9 + "vw");
      $("#interludeBandB")?.style.setProperty("--parallax-x", local * 12 + "vw");
      $("#interludeBandC")?.style.setProperty("--parallax-x", -local * 6 + "vw");
    }
  }
  window.addEventListener("scroll", () => {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
  }, { passive: true });
  window.addEventListener("resize", () => {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
  }, { passive: true });
  updateScroll();

  const heroScene = $("#heroScene");
  const destinations = ["An email with the order details", "An update inside the app", "A message for your fulfillment partner"];
  let pointerX = 0.5;
  let pointerY = 0.5;
  let targetX = 0.5;
  let targetY = 0.5;
  let activeStrand = -1;
  const strength = [1, 1, 1];
  heroScene?.addEventListener("pointermove", (event) => {
    const box = heroScene.getBoundingClientRect();
    targetX = (event.clientX - box.left) / box.width;
    targetY = (event.clientY - box.top) / box.height;
  });
  heroScene?.addEventListener("pointerleave", () => {
    targetX = targetY = 0.5;
  });
  $$(".signal-ends a").forEach((link, index) => {
    const select = () => {
      activeStrand = index;
      setText($("#signalCaption"), destinations[index]);
    };
    const clear = () => {
      activeStrand = -1;
      setText($("#signalCaption"), "One update, three channels");
    };
    link.addEventListener("pointerenter", select);
    link.addEventListener("focus", select);
    link.addEventListener("pointerleave", clear);
    link.addEventListener("blur", clear);
  });
  const canvasStates = $$("#heroCanvas, #footerCanvas").map((element) => {
    const theme = getComputedStyle(element);
    return {
      element,
      context: element.getContext("2d"),
      hero: element.id === "heroCanvas",
      colors: ["oxide", "wheat", "blue"].map((color) => theme.getPropertyValue("--strand-" + color).trim()),
      width: 0,
      height: 0,
      visible: true,
    };
  });

  function paintCanvas({ context: ctx, width: w, height: h, hero, colors }, time) {
    if (!ctx || !w || !h) return;
    ctx.clearRect(0, 0, w, h);
    const phase = time * 0.00047;
    for (let group = 0; group < 3; group++) {
      ctx.strokeStyle = ctx.fillStyle = colors[group];
      for (let strand = 0; strand < 24; strand++) {
        const n = strand / 23;
        const twist = Math.sin(phase + n * 2.7 + group * 0.7);
        const x0 = -0.025 * w, y0 = h * (0.51 + (n - 0.5) * 0.044);
        const x1 = w * (0.36 + n * 0.14), y1 = h * (-0.72 + 1.6 * n + 0.24 * twist + (pointerY - 0.5) * 0.3);
        const x2 = w * (0.55 + 0.04 * twist + (pointerX - 0.5) * 0.12), y2 = h * (1.81 - 1.66 * n + 0.18 * twist);
        const x3 = hero ? (w <= 600 ? 0.765 : 0.855) * w : 1.03 * w;
        const y3 = h * (0.18 + 0.32 * group + (n - 0.5) * 0.012);
        ctx.lineWidth = n > 0.94 ? 1.65 : 0.85;
        ctx.globalAlpha = hero ? 0.52 * strength[group] : 0.2;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.bezierCurveTo(x1, y1, x2, y2, x3, y3);
        ctx.stroke();
        if (hero && strand % 6 === 0) {
          const t = (phase * 0.19 + n + group * 0.23) % 1;
          ctx.globalAlpha = strength[group];
          ctx.beginPath();
          ctx.arc(cubic(x0, x1, x2, x3, t), cubic(y0, y1, y2, y3, t), 1.7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.globalAlpha = 1;
  }
  function cubic(a, b, c, d, t) {
    const inverse = 1 - t;
    return inverse ** 3 * a + 3 * inverse ** 2 * t * b + 3 * inverse * t ** 2 * c + t ** 3 * d;
  }
  canvasStates.forEach((state) => {
    const resize = () => {
      const rect = state.element.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      state.width = rect.width;
      state.height = rect.height;
      state.element.width = Math.max(1, Math.round(rect.width * ratio));
      state.element.height = Math.max(1, Math.round(rect.height * ratio));
      state.context?.setTransform(ratio, 0, 0, ratio, 0, 0);
      paintCanvas(state, 0);
    };
    new ResizeObserver(resize).observe(state.element);
  });
  let canvasFrame = 0;
  let lastFrame = 0;
  let elapsed = 0;
  const onScreen = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const state = canvasStates.find(({ element }) => element === entry.target);
      if (state) state.visible = entry.isIntersecting;
    });
    startCanvasMotion();
  });
  canvasStates.forEach(({ element }) => onScreen.observe(element));
  function animateCanvases(time) {
    canvasFrame = 0;
    if (document.hidden) return;
    const delta = Math.min(40, time - (lastFrame || time));
    lastFrame = time;
    if (!motionPaused) elapsed += delta;
    const blend = 1 - Math.exp(-delta / 120);
    pointerX += (targetX - pointerX) * blend;
    pointerY += (targetY - pointerY) * blend;
    strength.forEach((value, i) => {
      const target = activeStrand < 0 || activeStrand === i ? 1 : 0.18;
      strength[i] += (target - value) * blend;
    });
    canvasStates.filter(({ visible }) => visible).forEach((state) => paintCanvas(state, elapsed));
    if (!motionPaused && canvasStates.some(({ visible }) => visible)) canvasFrame = requestAnimationFrame(animateCanvases);
  }
  function startCanvasMotion() {
    if (!motionPaused && !canvasFrame && !document.hidden && canvasStates.some(({ visible }) => visible)) canvasFrame = requestAnimationFrame(animateCanvases);
    if (motionPaused) {
      cancelAnimationFrame(canvasFrame);
      canvasFrame = 0;
    }
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && canvasFrame) cancelAnimationFrame(canvasFrame);
    canvasFrame = 0;
    startCanvasMotion();
  });
  startCanvasMotion();
})();

/* Lightweight requestAnimationFrame scroll choreographer; no layout-thrashing animation libraries. */
(() => {
  const friction = document.querySelector("#features"),
    channels = document.querySelector("#channels"),
    rules = document.querySelector("#rulebook"),
    trust = document.querySelector("#reliability");
  let pending = false;
  const motionToggle = document.querySelector("#motionToggle");
  const canMove = () =>
    !matchMedia("(prefers-reduced-motion:reduce)").matches &&
    motionToggle?.getAttribute("aria-pressed") !== "true";
  function render() {
    pending = false;
    const moving = canMove();
    const targets = [friction, channels, rules, trust].filter(Boolean);
    if (!moving) {
      friction?.style.setProperty("--friction-translate", "0px");
      rules?.style.setProperty("--rules-scan-x", "0px");
      trust?.style.setProperty("--core-lift", "0px");
    }
    for (const section of targets) {
      const rect = section.getBoundingClientRect();
      if (rect.bottom < -100 || rect.top > innerHeight + 100) continue;
      const p = Math.min(
        1,
        Math.max(0, (innerHeight - rect.top) / (innerHeight + rect.height)),
      );
      if (!moving && section !== channels) continue;
      if (section === friction)
        friction.style.setProperty(
          "--friction-translate",
          ((0.5 - p) * 75).toFixed(1) + "px",
        );
      if (section === rules)
        rules.style.setProperty("--rules-scan-x", (p * 420).toFixed(1) + "px");
      if (section === trust)
        trust.style.setProperty(
          "--core-lift",
          ((0.5 - p) * 22).toFixed(1) + "px",
        );
      if (section === channels) {
        const cards = [...channels.querySelectorAll(".channel-world")];
        const links = channels.querySelectorAll(".channel-tabs a");
        const tops = [...channels.querySelectorAll(".channel-anchor")].map(
          (anchor) => anchor.getBoundingClientRect().top,
        );
        const active = Math.max(
          0,
          tops.findLastIndex((top) => top < innerHeight * 0.55),
        );
        cards.forEach((card, i) => {
          const cover = Math.max(
            0,
            Math.min(1, 1 - (tops[i + 1] ?? innerHeight) / innerHeight),
          );
          card.style.setProperty("--cover", cover.toFixed(3));
          if (i === active) links[i].setAttribute("aria-current", "location");
          else links[i].removeAttribute("aria-current");
        });
      }
    }
  }
  function schedule() {
    if (!pending) {
      pending = true;
      requestAnimationFrame(render);
    }
  }
  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", schedule, { passive: true });
  motionToggle?.addEventListener("click", schedule);
  render();
})();
