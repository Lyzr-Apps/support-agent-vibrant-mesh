import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Send, Minus, X, Loader2, Bot } from 'lucide-react'
import { callAIAgent } from '@/utils/aiAgent'
import type { NormalizedAgentResponse } from '@/utils/aiAgent'

// Agent ID from orchestrator
const AGENT_ID = "6964e504ee6d749fb303c07d"

// TypeScript interfaces based on actual test response
interface AgentResult {
  answer: string
  sources_used: string[]
  confidence: number
  follow_up_suggestions: string[]
  needs_human_escalation: boolean
}

interface AgentResponse {
  status: 'success' | 'error'
  result: AgentResult
  metadata: {
    agent_name: string
    timestamp: string
  }
}

interface Message {
  id: string
  type: 'user' | 'agent' | 'system'
  content: string
  timestamp: Date
  followUpSuggestions?: string[]
}

// Quick action questions
const QUICK_QUESTIONS = [
  "How do I reset my password?",
  "What are your business hours?",
  "How do I contact support?",
  "Where can I find documentation?"
]

// Typing indicator component (defined outside to prevent re-creation)
function TypingIndicator() {
  return (
    <div className="flex gap-1 p-3 bg-gray-100 rounded-2xl rounded-bl-sm w-fit">
      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
    </div>
  )
}

// Message bubble component (defined outside to prevent re-creation)
function MessageBubble({ message }: { message: Message }) {
  const isUser = message.type === 'user'
  const isSystem = message.type === 'system'

  if (isSystem) {
    return (
      <div className="flex justify-center my-4">
        <div className="text-sm text-gray-500 bg-gray-50 px-4 py-2 rounded-full">
          {message.content}
        </div>
      </div>
    )
  }

  return (
    <div className={`flex gap-2 mb-4 ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && (
        <Avatar className="h-8 w-8 flex-shrink-0">
          <AvatarFallback className="bg-blue-100 text-blue-600">
            <Bot className="h-4 w-4" />
          </AvatarFallback>
        </Avatar>
      )}
      <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} max-w-[80%]`}>
        <div
          className={`px-4 py-2 rounded-2xl ${
            isUser
              ? 'bg-[#2563EB] text-white rounded-br-sm'
              : 'bg-gray-100 text-gray-900 rounded-bl-sm'
          }`}
        >
          <div className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</div>
        </div>
        <div className="text-xs text-gray-500 mt-1 px-1">
          {message.timestamp.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
          })}
        </div>
      </div>
    </div>
  )
}

// Quick action chip component (defined outside to prevent re-creation)
function QuickActionChip({ text, onClick }: { text: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="px-4 py-2 bg-white border border-gray-200 rounded-full text-sm text-gray-700 hover:bg-gray-50 hover:border-gray-300 transition-colors"
    >
      {text}
    </button>
  )
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      type: 'system',
      content: "Hi! I'm here to help. How can I assist you today?",
      timestamp: new Date()
    }
  ])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isMinimized, setIsMinimized] = useState(false)
  const [showQuickActions, setShowQuickActions] = useState(true)
  const [followUpSuggestions, setFollowUpSuggestions] = useState<string[]>([])
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isLoading])

  const sendMessage = async (messageText: string) => {
    if (!messageText.trim() || isLoading) return

    // Hide quick actions after first message
    setShowQuickActions(false)

    // Add user message
    const userMessage: Message = {
      id: Date.now().toString(),
      type: 'user',
      content: messageText,
      timestamp: new Date()
    }
    setMessages(prev => [...prev, userMessage])
    setInputValue('')
    setIsLoading(true)

    try {
      // Call AI agent
      const result = await callAIAgent(messageText, AGENT_ID)

      if (result.success && result.response.status === 'success') {
        const agentData = result.response.result as AgentResult

        // Add agent response
        const agentMessage: Message = {
          id: (Date.now() + 1).toString(),
          type: 'agent',
          content: agentData.answer || 'I apologize, but I could not generate a response.',
          timestamp: new Date(),
          followUpSuggestions: agentData.follow_up_suggestions || []
        }
        setMessages(prev => [...prev, agentMessage])

        // Update follow-up suggestions
        if (agentData.follow_up_suggestions && agentData.follow_up_suggestions.length > 0) {
          setFollowUpSuggestions(agentData.follow_up_suggestions)
        }
      } else {
        // Error response
        const errorMessage: Message = {
          id: (Date.now() + 1).toString(),
          type: 'agent',
          content: result.response.message || 'I apologize, but I encountered an error. Please try again.',
          timestamp: new Date()
        }
        setMessages(prev => [...prev, errorMessage])
      }
    } catch (error) {
      console.error('Chat error:', error)
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: 'agent',
        content: 'I apologize, but something went wrong. Please try again.',
        timestamp: new Date()
      }
      setMessages(prev => [...prev, errorMessage])
    } finally {
      setIsLoading(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    sendMessage(inputValue)
  }

  const handleQuickAction = (question: string) => {
    sendMessage(question)
  }

  const handleFollowUpClick = (suggestion: string) => {
    sendMessage(suggestion)
    setFollowUpSuggestions([])
  }

  if (isMinimized) {
    return (
      <div className="fixed bottom-6 right-6 z-50">
        <button
          onClick={() => setIsMinimized(false)}
          className="bg-[#2563EB] text-white rounded-full p-4 shadow-lg hover:bg-blue-700 transition-colors"
        >
          <Bot className="h-6 w-6" />
        </button>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl h-[600px] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-[#2563EB] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-white/20 p-2 rounded-lg">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-semibold text-lg">Support Chat</h1>
              <p className="text-xs text-blue-100">We're here to help</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsMinimized(true)}
              className="p-1.5 hover:bg-white/10 rounded transition-colors"
              aria-label="Minimize"
            >
              <Minus className="h-5 w-5" />
            </button>
            <button
              onClick={() => setIsMinimized(true)}
              className="p-1.5 hover:bg-white/10 rounded transition-colors"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Messages Area */}
        <ScrollArea className="flex-1 p-6" ref={scrollAreaRef}>
          <div className="space-y-1">
            {messages.map(message => (
              <MessageBubble key={message.id} message={message} />
            ))}

            {/* Typing indicator */}
            {isLoading && (
              <div className="flex gap-2 mb-4">
                <Avatar className="h-8 w-8 flex-shrink-0">
                  <AvatarFallback className="bg-blue-100 text-blue-600">
                    <Bot className="h-4 w-4" />
                  </AvatarFallback>
                </Avatar>
                <TypingIndicator />
              </div>
            )}

            {/* Quick Actions - Show on initial load */}
            {showQuickActions && messages.length === 1 && !isLoading && (
              <div className="mt-6 space-y-3">
                <p className="text-sm text-gray-600 font-medium">Quick questions:</p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_QUESTIONS.map((question, index) => (
                    <QuickActionChip
                      key={index}
                      text={question}
                      onClick={() => handleQuickAction(question)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Follow-up suggestions */}
            {followUpSuggestions.length > 0 && !isLoading && (
              <div className="mt-4 space-y-3">
                <p className="text-sm text-gray-600 font-medium">Suggested follow-ups:</p>
                <div className="flex flex-wrap gap-2">
                  {followUpSuggestions.map((suggestion, index) => (
                    <QuickActionChip
                      key={index}
                      text={suggestion}
                      onClick={() => handleFollowUpClick(suggestion)}
                    />
                  ))}
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        <Separator />

        {/* Input Section */}
        <div className="p-4 bg-white">
          <form onSubmit={handleSubmit} className="flex gap-2">
            <Input
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Type your question..."
              disabled={isLoading}
              className="flex-1 focus-visible:ring-[#2563EB]"
            />
            <Button
              type="submit"
              disabled={!inputValue.trim() || isLoading}
              className="bg-[#2563EB] hover:bg-blue-700"
            >
              {isLoading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Send className="h-5 w-5" />
              )}
            </Button>
          </form>
          <p className="text-xs text-gray-500 mt-2 text-center">
            Press Enter to send
          </p>
        </div>
      </Card>
    </div>
  )
}
