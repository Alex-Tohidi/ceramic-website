// The About page (about.html), from the owner's resume and artist details.
// Edit the words here; js/about-page.js lays them out. Keep it short and in
// the first person.

export const ABOUT = {
  name: "Alexander Tohidi",
  role: "Architect, computational designer and ceramic artist · Sydney",

  intro: [
    "I am an Australian architect, computational designer and ceramic artist, based in Sydney. My practice sits where clay, robotics and 3D printing meet: large-format printing with local earth, and the toolpaths that drive it, grounded in the vernacular earthen architecture of hot, arid climates.",
    "With a computer science degree behind the architecture, I write my own tools, and build the geometry, toolpaths and machine code of each piece myself. I know the process end to end: specifying, commissioning and running robotic clay-printing cells, developing clay bodies and firing large pieces.",
  ],

  // the picture beside the introduction
  image: {
    src: "media/about/portrait.jpg",
    alt: "Alexander Tohidi in front of a blackboard of torus drawings, holding a printed torus",
    caption: "Alexander Tohidi, with a printed torus.",
    check: true, // written by Claude: shown in red until checked
  },

  quote: "Earth and clay are arguably the definition of matter itself: everything else we build with is ultimately extracted from them. The oldest material we have, and yet full of untapped possibility.",

  story: [
    "My Master of Philosophy at UNSW, Designing for Extreme Heat: Strategies towards 3D Printing of Earth Structures, produced printed ceramic and cob prototypes up to a one-to-one wall segment in local clay and fibre, and a published paper on self-shading printed earth walls.",
    "Before the studio came twenty years in architecture, structural and digital engineering on major Australian projects, and teaching computational design at the University of Sydney and UNSW. I have led a clay 3D-printing programme for an industrial additive-manufacturing company, worked in concrete and large-scale plastic 3D printing, and built superadobe domes with community groups.",
  ],

  practice: [
    {
      title: "Clay and earth printing",
      text: "Large-format printing in clay, cob and porcelain since 2020: nozzle design, toolpaths, single continuous prints, drying and firing large pieces, glazing printed surfaces. From 10 cm vessels to a one-to-one earth wall and printed domes.",
    },
    {
      title: "Robots and machines",
      text: "Specifying, commissioning and running clay-printing cells: SCARA and gantry printers, and industrial arms (KUKA, ABB) through RoboDK, ROS and my own G-code.",
    },
    {
      title: "Code and computation",
      text: "Grasshopper, Dynamo, Revit and Rhino, written into with Python and C#. Parametric and generative design, environmental analysis, and BIM for infrastructure.",
    },
  ],

  // newest first, like layers of a print
  experience: [
    { years: "2020 – now", role: "Clay and earth 3D printing", org: "A.T. 3D Earth, Sydney", text: "Research-based practice in large-format additive manufacturing with clay, cob and porcelain." },
    { years: "2021 – 23", role: "Researcher", org: "University of New South Wales", text: "Printing one-to-one architectural elements in sustainable materials; vernacular architecture, ceramics, robotics, and urban heat." },
    { years: "2021", role: "Designer", org: "CNC Design", text: "Started the clay 3D-printing side of the business, alongside large-scale thermoplastic printing and toolpath design." },
    { years: "2019 – 21", role: "Lead computational designer", org: "Architectus", text: "Design competitions, environmental analysis and responsive facades, Revit plug-ins, and training for the studio." },
    { years: "2017 – 19", role: "Digital engineering manager", org: "BG&E", text: "Bridges, roads and buildings, including Sydney Metro and Quay Quarter Tower; AI, point clouds, photogrammetry and 3D printing." },
    { years: "2015 – 17", role: "BIM coordinator", org: "Jacobs", text: "Federated models for WestConnex, one of Sydney's largest infrastructure projects." },
    { years: "2011 – 14", role: "BIM manager", org: "Bonacci Group", text: "Structural drawings for high-rise buildings, including Vision Tower in Brisbane, and tools to automate them." },
    { years: "2004 – 11", role: "Structural drafting manager", org: "Australian Prestressing Services", text: "Post-tensioned concrete slabs; plug-ins that measured the concrete and reinforcement in each design." },
    { years: "2001 – 04", role: "Founder", org: "R.O.S.E. Interiors", text: "Interior design, curtains and upholstery for homes and businesses, made and installed by hand." },
  ],

  education: [
    { what: "Master of Philosophy, Architecture and Computation", where: "UNSW Sydney", years: "2020 – 23" },
    { what: "Bachelor of Computer Science and Technology", where: "University of Sydney", years: "2009 – 13" },
    { what: "Certificate IV, Interior Design", where: "TAFE NSW", years: "2002 – 04" },
    { what: "Bachelor of Electronic Engineering", where: "Isfahan University of Technology", years: "1997 – 2000" },
  ],

  teaching: [
    "Tutor, Algorithmic Architecture, University of Sydney, 2019 – 22",
    "Tutor, Computational Design Methods, UNSW, 2019 – 22",
    "Guest lecturer: BIM, University of Sydney, 2021; 3D printing, UNSW, 2022; clay 3D printing, Bond University, 2023",
    "Revit and Dynamo instructor for architecture and engineering firms, Redstack and A2K, 2017 – 19",
  ],

  talks: [
    "CAADRIA 2022, Sydney: a workshop printing large architectural elements in local earth",
    "BiLT 2022, Gold Coast: 3D printing large objects in local earth",
    "BiLT 2021, Sydney: environmentally responsive facades and data analysis",
    "Narara Eco Village 2022: building an earthen floor",
    "NASA hackathon, Europe, winning team: a 3D-printed structure for the surface of Mars",
    "Autodesk webinar, Digital User Group New Zealand and Sydney Dynamo User Group: generative and computational design",
  ],

  publications: [
    "Tohidi, A., Gomaa, M., Haeusler, M. H. and Shiel, J. 3D printing self-shading wall structure with earth.",
    "Yu, D., Irger, M., Tohidi, A. and Haeusler, M. H. Designing out heat: developing a computer-aided street layout tool to address urban heat in streets and suburbs.",
  ],

  languages: "English, Arabic and Farsi",

  links: [
    { label: "Email", text: "alex.tohidi@outlook.com", href: "mailto:alex.tohidi@outlook.com" },
    { label: "Instagram", text: "@alexandertohid", href: "https://www.instagram.com/alexandertohid/" },
    { label: "LinkedIn", text: "Alexander Tohidi", href: "https://www.linkedin.com/in/alexander-tohidi-9ba34161/" },
  ],
};
