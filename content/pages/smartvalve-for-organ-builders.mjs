/**
 * smARTvalve for organ builders (Prismic page "smartvalve-for-organ-builders"): the B2B page.
 * Message (Anthony, 2026-12-28): smARTvalve is a complete system (valves in their own valve panel, divider and
 * control boards, built-in blower, all in a smARTvalve chest), supplied to organ builders. No loose valves, no
 * self-assembly. The system is open: chests go into any façade or existing organ, play alongside an existing organ,
 * and take any MIDI. No prices, no competitor names, never name partners.
 * Audience (Anthony, 2026-12-29): organ builders who want to build organs with this technology, and see how cost
 * effective it is: no large blowers, no regulating chambers, none of the labour of the big mechanical parts.
 * We have no technical documentation to hand out: never offer it.
 * Nothing that is already on /smartvalve (technology, expression, VPP, digital stops, Optical MIDI, specs, lab videos):
 * this page is about buying and integrating chests, and links to /smartvalve for the rest.
 */
export default {
  type: "page",
  uid: "smartvalve-for-organ-builders",
  title: "smARTvalve for organ builders",
  theme: "decap",
  meta_title: "smARTvalve Chests for Organ Builders | Proportional Pipe Valves",
  meta_description: "smARTvalve chests for organ builders: proportional pipe valves with built-in blower. No large blowers, no regulating chambers, less mechanical work.",
  slices: [
    {
      type: "site_hero",
      primary: {
        layout: "Split",
        title: "smARTvalve chests for organ builders",
        intro: "Build organs with the latest pipe valve technology, without large blowers, regulating chambers or the labour of heavy mechanical parts.",
        primary_cta_label: "Discuss your project",
        primary_cta_link: "#contact-form",
        secondary_cta_label: "Discover smARTvalve",
        secondary_cta_link: "/smartvalve",
        image_shape: "Landscape 4:3",
        image_fit: "Cover",
        image_brief: "A church interior with an organ console in the choir"
      }
    },
    {
      type: "site_statement",
      primary: {
        statement: "smARTvalve is not a loose valve. *It is a system, and every part is built for the others.*",
        caption: "The valves, the valve panel they sit in, the electronics and the blower are designed, built and calibrated together in Herentals. That is how every pipe gets exactly the wind it needs, 2,000 times a second."
      }
    },
    {
      type: "site_text_media",
      primary: {
        title: "Less to build, less to house",
        body: "In a traditional organ, much of the cost goes into the wind system and the mechanics around the pipes. A smARTvalve chest brings its own wind and regulates every pipe electronically, so a large part of that work disappears:\n\n- **No large blowers:** every chest has its own compact, speed-controlled blower\n- **No regulating chambers:** there are no reservoirs or regulators to build or maintain, because every valve controls the pressure at its own pipe\n- **No heavy mechanical parts:** no key or stop action to build and adjust, and much less workshop labour\n\nThe organ takes less space, less material and fewer hours to build. Your craft goes into the pipes, the case and the sound.",
        media_side: "Image right"
      }
    },
    {
      type: "site_text_media",
      primary: {
        title: "What a smARTvalve chest contains",
        body: "Every smARTvalve chest is a complete, self-contained unit, designed for your organ and tested in our Herentals workshop before delivery.\n\n- **smARTvalves:** one proportional valve per pipe, each with its own pressure sensor and processor\n- **The valve panel:** made to measure for each organ, with channels so every valve senses the pressure inside and outside the chest\n- **Divider and control boards:** they connect every valve to MIDI\n- **A built-in blower:** speed-controlled, so the chest needs no reservoir or regulator\n\nA valve cannot do its job outside this system. That is why we do not sell loose valves or kits for self-assembly.",
        media_side: "Image right",
        aspect: "Square",
        media_background: "Card",
        image_brief: "A single smARTvalve, product shot"
      }
    },
    {
      type: "site_text_media",
      primary: {
        title: "Built into any organ",
        body: "smARTvalve chests are modular units. That makes them easy to place wherever the organ needs them:\n\n- **In a new organ or façade**, fixed or transportable\n- **Inside an existing organ**, to add ranks or new possibilities without rebuilding the instrument\n- **Alongside an existing organ**, playing together with it and its control system. We look at the limits of the original system per project.\n\nThe chests play from anything that sends MIDI: a console, a sequencer, a DAW or a computer.",
        media_side: "Image left",
        aspect: "Landscape 4:3",
        tone: "Tinted",
        image_brief: "Technicians assembling a modular organ from flight cases"
      }
    },
    {
      type: "site_quote",
      primary: {
        quote: "This technology essentially turns a pipe organ into a physical synthesizer.",
        name: "Studio 31, Basel",
        role: "On L'Explorateur, the transportable concert organ with smARTvalve on every pipe"
      }
    },
    {
      type: "site_text_media",
      primary: {
        title: "Any pipe layout you can draw",
        body: "The valve panel is our own design, but it does not limit yours. Its width and depth are made to measure, and the pipes can stand in any arrangement the façade asks for: a straight row, an arc, a bent arch or a layout of your own.\n\nWe design the valve panels and the pipe layout in PipeCreator, our own software. In its 3D view, PipeViewer, you and your team see the organ before it is built. Once it plays, PipeCreator shows a live pressure curve and diagnostics for every valve.",
        media_side: "Image right",
        aspect: "Landscape 4:3",
        image_brief: "3D render of a smARTvalve chest with pipes in a curved layout, next to a person for scale"
      }
    },
    {
      type: "site_steps",
      primary: {
        eyebrow: "Working with us",
        title: "From first question to a playing organ"
      },
      items: [
        {
          title: "Tell us about the project",
          body: "A new organ, a façade or an existing instrument: the number of pipes, the space and what the organ should do."
        },
        {
          title: "A proposal for your organ",
          body: "We work out the chests and the pipe layout for your project, and what that saves on wind system and mechanics."
        },
        {
          title: "Demonstration",
          body: "Hear smARTvalve on organ pipes, in our Herentals workshop or by video call."
        },
        {
          title: "Chests designed and built",
          body: "We design the smARTvalve chests for your organ, build and test them, and support your team with installation and configuration."
        }
      ]
    },
    {
      type: "site_faq",
      primary: {
        title: "Questions from organ builders"
      },
      items: [
        {
          question: "Can I buy a few loose smARTvalves?",
          answer: "No. smARTvalve only works as part of its own system: the valve panel with its pressure channels, the divider and control boards, and the built-in blower. We supply it to organ builders as complete smARTvalve chests, designed for the organ. We do not sell loose valves or kits for self-assembly."
        },
        {
          question: "Can smARTvalve go into an existing organ?",
          answer: "Yes. smARTvalve chests can be built into an existing organ or set up alongside it, and play together with it. In a full smARTvalve organ everything is set in software; when smARTvalve extends an existing installation, the limits of its original control system apply. We look at every project first."
        },
        {
          question: "Is smARTvalve proven in practice?",
          answer: "Yes. smARTvalve plays in L'Explorateur, Yves Rechsteiner's transportable concert organ with smARTvalve on every pipe: more than 30 performances since 2023, and set up in under two hours from the truck arriving. [Read the case study](/work/yves-rechsteiner)."
        },
        {
          question: "What does it cost?",
          answer: "That depends on the number of pipes and the project. Tell us about your organ and we send you a proposal."
        }
      ]
    },
    {
      type: "contact_form",
      primary: {
        eyebrow: "For organ builders",
        title: "Discuss your project or ask for a demonstration",
        intro: "Tell us about your workshop and your organ project. We reply personally.",
        recipient: "decap",
        topics: "Proposal for a project, Demonstration, Integration question",
        default_topic: "Proposal for a project",
        show_phone: true,
        show_location: false,
        message_placeholder: "Your workshop, the organ (new, façade or existing), the number of pipes and what you would like smARTvalve to do…",
        submit_label: "Send request",
        success_title: "Thank you",
        success_body: "Your request is with us. We reply personally.",
        aside_title: "Decap Herentals",
        aside_body: "Langepad 51C, 2200 Herentals, Belgium\n\n+32 14 22 44 94\n\n[info@decap.be](mailto:info@decap.be)\n\nsmARTvalve is designed, built and programmed in our own workshop."
      }
    }
  ]
};
