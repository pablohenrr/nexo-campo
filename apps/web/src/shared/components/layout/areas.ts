import { CloudRain, Image, LandPlot, MessageSquare, Newspaper, Sprout } from 'lucide-react'

export const areas = [
  { to: '/', label: 'Fazenda', icon: LandPlot, end: true },
  { to: '/atividades', label: 'Atividades', icon: Sprout, end: false },
  { to: '/alertas', label: 'Alertas', icon: CloudRain, end: false },
  { to: '/noticias', label: 'Notícias', icon: Newspaper, end: false },
  { to: '/evidencias', label: 'Evidências', icon: Image, end: false },
  { to: '/mensagens', label: 'Mensagens', icon: MessageSquare, end: false },
]
