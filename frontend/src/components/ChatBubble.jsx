import React from 'react'
import { motion } from 'framer-motion'
import { Bot, Paperclip, User } from 'lucide-react'

const ChatBubble = ({ message }) => {
  const isAssistant = message.role === 'assistant'
  const timestamp = message.timestamp
    ? new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      className={`flex w-full gap-3 ${isAssistant ? 'justify-start' : 'justify-end'}`}
    >
      {isAssistant && (
        <div className="mt-1 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-700 shadow-sm">
          <Bot className="h-5 w-5" />
        </div>
      )}

      <div
        className={`max-w-[85%] rounded-[1.5rem] px-4 py-3 shadow-sm ${
          isAssistant
            ? 'rounded-tl-md border border-slate-200 bg-white text-slate-800'
            : 'rounded-tr-md bg-slate-950 text-white'
        }`}
      >
        <p className="whitespace-pre-wrap text-sm leading-6">{message.text}</p>
        {Array.isArray(message.attachments) && message.attachments.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {message.attachments.map((attachment) => (
              <span
                key={`${attachment.name}-${attachment.size || 'x'}`}
                className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${
                  isAssistant ? 'bg-slate-100 text-slate-700' : 'bg-white/10 text-slate-100'
                }`}
              >
                <Paperclip className="h-3.5 w-3.5" />
                {attachment.name}
              </span>
            ))}
          </div>
        )}
        <p className={`mt-2 text-[10px] ${isAssistant ? 'text-slate-400' : 'text-white/70'}`}>{timestamp}</p>
      </div>

      {!isAssistant && (
        <div className="mt-1 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl bg-slate-950 text-white shadow-sm">
          <User className="h-5 w-5" />
        </div>
      )}
    </motion.div>
  )
}

export default ChatBubble

