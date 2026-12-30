/**
 * Configurator page (Prismic page "configurator"): a title, the smARTvalve chest configurator, how it works, the
 * smARTvalve figures, questions and a link to the smARTvalve page. Dark smARTvalve style. Figures and claims
 * from content/FACTS.md ("smARTvalve in detail") and from what the configurator itself does.
 */
export default {
  type: "page",
  uid: "configurator",
  title: "smARTvalve chest configurator",
  theme: "smartvalve",
  meta_title: "Configure your smARTvalve chest | Decap",
  meta_description:
    "Choose ranks and notes, pick a chest size, place the pipes and see your smARTvalve organ chest in 3D with a price estimate. Ask us about your configuration.",
  slices: [
    {
      type: "site_hero",
      primary: {
        layout: "Centered",
        eyebrow: "smARTvalve",
        title: "Configure your smARTvalve chest",
        intro:
          "Choose the ranks and notes, the chest and its finish, and see your organ chest in 3D with a price estimate.",
      },
    },
    {
      type: "smart_valve_module_configurator",
      primary: {
        tone: "Default",
      },
    },
    {
      type: "site_steps",
      primary: {
        title: "From your choices to a quote",
      },
      items: [
        {
          title: "Start from a setup",
          body: "Open one of our standard setups or start with a blank chest. Add the ranks you want and set the notes each rank covers.",
        },
        {
          title: "Choose the chest and its finish",
          body: "Pick a chest size, then the sides, the pipe panel and the stain of the pipes. The 3D view and the estimate follow every change.",
        },
        {
          title: "Ask us about it",
          body: "Send us your configuration with your question, or save it as a PDF. We reply personally and confirm the final price in your quote.",
        },
      ],
    },
    {
      type: "site_facts",
      primary: {
        layout: "Stats",
        title: "Every pipe its own valve",
        intro:
          "Every pipe on the chest gets its own smARTvalve: a proportional valve with its own sensor and processor, sitting in the wind chest a few millimetres from the pipe foot.",
        tone: "Tinted",
      },
      items: [
        { value: "2,000×", label: "a second, the pressure at every pipe is measured and corrected" },
        { value: "0–400%", label: "of the voiced pressure, in real time while you play" },
        { value: "10 ms", label: "to full pressure, without overshoot or dip" },
        { value: "No regulator", label: "or reservoir needed: connect the blower, and smARTvalve does the rest" },
      ],
    },
    {
      type: "site_faq",
      primary: {
        title: "Questions about the configurator",
      },
      items: [
        {
          question: "What is a rank?",
          answer:
            "A rank is one register: a row of pipes, one pipe per note. In the configurator you choose the ranks and, for each one, the lowest and the highest note.",
        },
        {
          question: "Is the price in the configurator final?",
          answer:
            "No. The amount is an estimate, not a binding offer. Decap confirms the final price in your quote.",
        },
        {
          question: "Why one smARTvalve per pipe?",
          answer:
            "smARTvalve controls the wind pressure to every single pipe, individually. That is why the configurator counts one valve for every pipe on your chest.",
        },
        {
          question: "Can I place the pipes myself?",
          answer:
            "Yes. Choose \"Arrange pipes\" on a rank to arrange its pipes on the chest in rows, shapes and your own order, and watch the result in 3D.",
        },
      ],
    },
    {
      type: "site_cta",
      primary: {
        title: "A pipe organ of your own",
        body: "What owning one is like: at home, in the studio, on stage or in the music school.",
        primary_cta_label: "The modular pipe organ",
        primary_cta_link: "/modular-pipe-organ",
        secondary_cta_label: "Discover smARTvalve",
        secondary_cta_link: "/smartvalve",
      },
    },
  ],
};
