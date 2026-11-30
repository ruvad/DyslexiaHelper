// Dyslexia Helper: passages for the reading-speed test.
// Written for this test (about 120 words each, similar difficulty), each with
// one question so that skimming doesn't count. The right answer is always
// options[0] here; the test page shuffles the options before showing them.

const PASSAGES = Object.freeze([
  {
    id: "octopus",
    text: "An octopus has three hearts and blue blood. Two of the hearts push blood through the gills, and the third sends it around the rest of the body. The blood is blue because it carries oxygen with copper instead of iron. An octopus can also change the colour of its skin in a fraction of a second. Thousands of tiny colour cells open and close like small bags of paint. This helps it hide from hungry fish and creep up on crabs. Octopuses are clever, too. In aquariums, some have learned to unscrew jars, and a few have even escaped from their tanks at night. Scientists are still trying to understand how an animal without a single bone can be so smart.",
    question: "Why is an octopus's blood blue?",
    options: ["It carries oxygen with copper", "It lives in very cold water", "It eats a lot of blue crabs"]
  },
  {
    id: "bees",
    text: "A honeybee can visit hundreds of flowers on a single trip. When she finds a good patch, she flies back to the hive and dances. In this waggle dance she runs in a straight line while shaking her body, then loops around and does it again. The direction of the straight run shows where the flowers are compared with the sun. The length of the waggle tells the other bees how far away they are. A worker bee lives only a few weeks in summer, and in her whole life she makes about a twelfth of a teaspoon of honey. So a jar of honey on your table is the work of thousands of busy bees.",
    question: "How does a bee tell the others how far away the flowers are?",
    options: ["By how long she waggles", "By the colour of her body", "By humming a high note"]
  },
  {
    id: "moon",
    text: "The Moon is slowly drifting away from Earth. Every year it moves about four centimetres farther out, which is roughly how fast your fingernails grow. Scientists know this because astronauts left mirrors on the Moon, and today lasers fired from Earth bounce off them and come back. By timing the light, researchers can measure the distance very precisely. Another strange fact is that we always see the same side of the Moon. That is because it spins exactly once each time it travels around Earth. Long ago the Moon was much closer, and it would have looked huge in the sky. Millions of years from now, it will look a little smaller than it does today.",
    question: "Why do we always see the same side of the Moon?",
    options: ["It spins once for each trip around Earth", "The other side is always dark", "Earth blocks the other side"]
  },
  {
    id: "sleep",
    text: "Sleep is not wasted time. While you sleep, your brain sorts through what happened during the day and stores the important parts as long-term memories. This is one reason why studying late into the night before a test often works worse than getting a full night of rest. Sleep doctors say that teenagers need about eight to ten hours each night, but many get far less. Part of the problem is that the teenage body clock shifts later, so falling asleep early feels difficult. Bright screens in bed can make it harder still. A regular routine helps: going to bed and waking up at similar times, even at weekends, makes falling asleep easier.",
    question: "How many hours of sleep do teenagers need, according to sleep doctors?",
    options: ["About eight to ten", "About five to six", "About twelve to fourteen"]
  },
  {
    id: "arches",
    text: "Some stone bridges built by the Romans are still standing after almost two thousand years. Their secret is the arch. When a cart rolls across an arch, its weight does not simply push straight down. Instead, each wedge-shaped stone presses against the stones on either side, and the weight travels around the curve and down into the ground. The stone at the very top is called the keystone, and it locks the others in place. Because the stones push against each other so tightly, many Roman arches needed no glue at all. Engineers still use the same idea today in bridges, tunnels and the doorways of tall buildings.",
    question: "What does an arch do with the weight on top of it?",
    options: ["Sends it around the curve into the ground", "Pushes it straight down through the middle", "Holds it together with strong glue"]
  },
  {
    id: "maple",
    text: "In early spring, farmers in eastern Canada drill small holes into maple trees and collect the clear, watery sap that drips out. The sap runs best when nights are below freezing and days are warm, because the changing temperature builds up pressure inside the tree. The sap tastes only slightly sweet, so it has to be boiled for hours until most of the water steams away. It takes about forty litres of sap to make just one litre of maple syrup. Quebec produces most of the world's supply, and the province even keeps a reserve of syrup in giant warehouses, in case a bad season leaves the shops empty.",
    question: "About how much sap does it take to make one litre of syrup?",
    options: ["About forty litres", "About four litres", "About four hundred litres"]
  },
  {
    id: "maps",
    text: "On many world maps, Greenland looks about as big as Africa. In reality, Africa is roughly fourteen times larger. The reason is that the Earth is round, but a paper map is flat. To flatten the globe, mapmakers have to stretch some parts of it. A popular map from 1569, made by Gerardus Mercator, keeps the shapes of coastlines correct and lets sailors steer by straight compass lines, but it stretches land more and more as it gets closer to the North and South Poles. That is why Canada, Russia and Greenland look enormous, while countries near the equator look smaller than they really are.",
    question: "Why does Greenland look so big on many world maps?",
    options: ["The map stretches land near the poles", "Greenland is covered in thick ice", "Mapmakers did not know its real size"]
  },
  {
    id: "lightning",
    text: "A bolt of lightning is hotter than the surface of the Sun. For a tiny moment, the air around it heats up to about thirty thousand degrees Celsius, roughly five times hotter than the Sun's surface. That sudden heat makes the air expand with a bang, and the bang is the thunder we hear. Light travels almost instantly, but sound is much slower, so you can use thunder to tell how far away a storm is. Count the seconds between the flash and the rumble, then divide by three. The answer is roughly the distance in kilometres. If you can hear thunder at all, the storm is close enough to be dangerous, so go inside.",
    question: "How can you tell roughly how far away lightning is?",
    options: ["Count the seconds to the thunder and divide by three", "Measure how bright the flash is", "Count the flashes in one minute"]
  }
]);
