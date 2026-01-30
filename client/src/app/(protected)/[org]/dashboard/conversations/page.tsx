import { ConversationsContainer } from "@/containers/conversations/conversations";
import { createServerApi } from "@/lib/wrapper";

export default async function ConversationsPage() {
  const api = await createServerApi("private");
  const conversationsRes = await api.messaging.GetConversations({
    page: 1,
    pageSize: 10,
  });

  const conversations = [
    {
      id: "1",
      title: "Sarah Johnson",
      lastMessage: "Hi, is my order still on the way?",
      lastMessageDate: new Date("2025-12-28T19:12:00"),
    },
    {
      id: "2",
      title: "Michael R.",
      lastMessage: "Thanks for the quick reply!",
      lastMessageDate: new Date("2025-12-28T18:47:00"),
    },
    {
      id: "3",
      title: "Emily Chen",
      lastMessage: "Can I change the delivery address?",
      lastMessageDate: new Date("2025-12-28T16:03:00"),
    },
    {
      id: "4",
      title: "Daniel López",
      lastMessage: "I sent the payment screenshot 👍",
      lastMessageDate: new Date("2025-12-28T14:26:00"),
    },
    {
      id: "5",
      title: "Aisha Khan",
      lastMessage: "The app keeps logging me out",
      lastMessageDate: new Date("2025-12-27T22:41:00"),
    },
    {
      id: "6",
      title: "Chris M.",
      lastMessage: "Is this available in blue?",
      lastMessageDate: new Date("2025-12-27T20:15:00"),
    },
    {
      id: "7",
      title: "Olivia Perez",
      lastMessage: "Perfect, I’ll place the order now 😊",
      lastMessageDate: new Date("2025-12-27T17:58:00"),
    },
    {
      id: "8",
      title: "Unknown Contact",
      lastMessage: "Hello?",
      lastMessageDate: new Date("2025-12-27T09:10:00"),
    },
    {
      id: "9",
      title: "Juan Martínez",
      lastMessage: "Buenas, nadie me responde desde ayer",
      lastMessageDate: new Date("2025-12-28T08:35:00"),
    },
    {
      id: "10",
      title: "Laura Gómez",
      lastMessage: "¿Tienen stock para hoy?",
      lastMessageDate: new Date("2025-12-28T07:50:00"),
    },
    {
      id: "11",
      title: "Kevin Brown",
      lastMessage: "I already sent my order number",
      lastMessageDate: new Date("2025-12-27T23:18:00"),
    },
    {
      id: "12",
      title: "María Fernanda",
      lastMessage: "El enlace de pago no me abre",
      lastMessageDate: new Date("2025-12-27T22:02:00"),
    },
    {
      id: "13",
      title: "Alex Turner",
      lastMessage: "Can you confirm the delivery time?",
      lastMessageDate: new Date("2025-12-27T21:11:00"),
    },
    {
      id: "14",
      title: "Sofía Ramírez",
      lastMessage: "Ya recibí el producto, gracias",
      lastMessageDate: new Date("2025-12-27T19:44:00"),
    },
    {
      id: "15",
      title: "Bruno Silva",
      lastMessage: "Preciso da nota fiscal",
      lastMessageDate: new Date("2025-12-27T18:20:00"),
    },
    {
      id: "16",
      title: "Natalie Wood",
      lastMessage: "Is there a warranty included?",
      lastMessageDate: new Date("2025-12-27T17:05:00"),
    },
    {
      id: "17",
      title: "Ricardo Torres",
      lastMessage: "¿Puedo cancelar el pedido?",
      lastMessageDate: new Date("2025-12-27T15:33:00"),
    },
    {
      id: "18",
      title: "Camila Ortega",
      lastMessage: "Les escribí por Instagram también",
      lastMessageDate: new Date("2025-12-27T14:10:00"),
    },
    {
      id: "19",
      title: "Thomas Lee",
      lastMessage: "That solves my issue, thank you",
      lastMessageDate: new Date("2025-12-27T13:02:00"),
    },
    {
      id: "20",
      title: "Paula Núñez",
      lastMessage: "¿Hacen envíos internacionales?",
      lastMessageDate: new Date("2025-12-27T11:49:00"),
    },
    {
      id: "21",
      title: "Andrés Molina",
      lastMessage: "Adjunté las fotos del problema",
      lastMessageDate: new Date("2025-12-27T10:25:00"),
    },
    {
      id: "22",
      title: "Jessica Miller",
      lastMessage: "Can someone help me with my account?",
      lastMessageDate: new Date("2025-12-26T22:58:00"),
    },
    {
      id: "23",
      title: "Fernando Ruiz",
      lastMessage: "Sigo esperando confirmación",
      lastMessageDate: new Date("2025-12-26T21:40:00"),
    },
    {
      id: "24",
      title: "Lucía Herrera",
      lastMessage: "¿Este precio incluye impuestos?",
      lastMessageDate: new Date("2025-12-26T20:15:00"),
    },
    {
      id: "25",
      title: "Mohammed Ali",
      lastMessage: "Please reply as soon as possible",
      lastMessageDate: new Date("2025-12-26T18:52:00"),
    },
    {
      id: "26",
      title: "Valentina Cruz",
      lastMessage: "Ok, quedo atenta",
      lastMessageDate: new Date("2025-12-26T17:30:00"),
    },
    {
      id: "27",
      title: "Diego Paredes",
      lastMessage: "No puedo iniciar sesión",
      lastMessageDate: new Date("2025-12-26T16:08:00"),
    },
    {
      id: "28",
      title: "Hannah Schmidt",
      lastMessage: "Do you offer refunds?",
      lastMessageDate: new Date("2025-12-26T14:55:00"),
    },
  ];

  return (
    <div className="h-full flex flex-col md:flex-row">
      <ConversationsContainer conversations={conversations} />
    </div>
  );
}
