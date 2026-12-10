// Gerado por generate_typescript_types (Supabase, projeto painel-pod).
// Não editar à mão: gere de novo após cada migração.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      anuncios: {
        Row: {
          atualizado_em: string
          canal: Database["public"]["Enums"]["canal"]
          categoria_id: string | null
          id: string
          id_externo: string
          permalink: string | null
          preco: number | null
          sku: string | null
          status: string | null
          titulo: string
          variacao_externa_id: string
          variacao_id: string | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          canal: Database["public"]["Enums"]["canal"]
          categoria_id?: string | null
          id?: string
          id_externo: string
          permalink?: string | null
          preco?: number | null
          sku?: string | null
          status?: string | null
          titulo?: string
          variacao_externa_id?: string
          variacao_id?: string | null
        }
        Update: {
          atualizado_em?: string
          canal?: Database["public"]["Enums"]["canal"]
          categoria_id?: string | null
          id?: string
          id_externo?: string
          permalink?: string | null
          preco?: number | null
          sku?: string | null
          status?: string | null
          titulo?: string
          variacao_externa_id?: string
          variacao_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "anuncios_variacao_id_fkey"
            columns: ["variacao_id"]
            isOneToOne: false
            referencedRelation: "variacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      configuracoes: {
        Row: {
          atualizado_em: string
          chave: string
          valor: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          chave: string
          valor: NonNullable<Json>
        }
        Update: {
          atualizado_em?: string
          chave?: string
          valor?: NonNullable<Json>
        }
        Relationships: []
      }
      contas_canal: {
        Row: {
          access_token_cifrado: string | null
          apelido: string | null
          atualizado_em: string
          canal: Database["public"]["Enums"]["canal"]
          conectado_em: string | null
          expira_em: string | null
          id: string
          refresh_token_cifrado: string | null
          status: string
          trava_renovacao_ate: string | null
          trava_sincronizacao_ate: string | null
          ultima_sincronizacao_em: string | null
          ultimo_erro: string | null
          vendedor_id: string | null
        }
        ComputedFields: never
        Insert: {
          access_token_cifrado?: string | null
          apelido?: string | null
          atualizado_em?: string
          canal: Database["public"]["Enums"]["canal"]
          conectado_em?: string | null
          expira_em?: string | null
          id?: string
          refresh_token_cifrado?: string | null
          status?: string
          trava_renovacao_ate?: string | null
          trava_sincronizacao_ate?: string | null
          ultima_sincronizacao_em?: string | null
          ultimo_erro?: string | null
          vendedor_id?: string | null
        }
        Update: {
          access_token_cifrado?: string | null
          apelido?: string | null
          atualizado_em?: string
          canal?: Database["public"]["Enums"]["canal"]
          conectado_em?: string | null
          expira_em?: string | null
          id?: string
          refresh_token_cifrado?: string | null
          status?: string
          trava_renovacao_ate?: string | null
          trava_sincronizacao_ate?: string | null
          ultima_sincronizacao_em?: string | null
          ultimo_erro?: string | null
          vendedor_id?: string | null
        }
        Relationships: []
      }
      custos_fornecedor: {
        Row: {
          custo: number
          fornecedor_id: string
          id: string
          variacao_id: string
          vigente_desde: string
        }
        ComputedFields: never
        Insert: {
          custo: number
          fornecedor_id: string
          id?: string
          variacao_id: string
          vigente_desde?: string
        }
        Update: {
          custo?: number
          fornecedor_id?: string
          id?: string
          variacao_id?: string
          vigente_desde?: string
        }
        Relationships: [
          {
            foreignKeyName: "custos_fornecedor_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custos_fornecedor_variacao_id_fkey"
            columns: ["variacao_id"]
            isOneToOne: false
            referencedRelation: "variacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      eventos_webhook: {
        Row: {
          application_id: string | null
          canal: Database["public"]["Enums"]["canal"]
          erro: string | null
          id: string
          payload: NonNullable<Json>
          processado_em: string | null
          recebido_em: string
          recurso: string | null
          tentativas: number
          topico: string | null
          user_id_externo: string | null
        }
        ComputedFields: never
        Insert: {
          application_id?: string | null
          canal: Database["public"]["Enums"]["canal"]
          erro?: string | null
          id?: string
          payload: NonNullable<Json>
          processado_em?: string | null
          recebido_em?: string
          recurso?: string | null
          tentativas?: number
          topico?: string | null
          user_id_externo?: string | null
        }
        Update: {
          application_id?: string | null
          canal?: Database["public"]["Enums"]["canal"]
          erro?: string | null
          id?: string
          payload?: NonNullable<Json>
          processado_em?: string | null
          recebido_em?: string
          recurso?: string | null
          tentativas?: number
          topico?: string | null
          user_id_externo?: string | null
        }
        Relationships: []
      }
      fornecedores: {
        Row: {
          ativo: boolean
          id: string
          nome: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          id?: string
          nome: string
          slug: string
        }
        Update: {
          ativo?: boolean
          id?: string
          nome?: string
          slug?: string
        }
        Relationships: []
      }
      gastos_anuncios: {
        Row: {
          canal: Database["public"]["Enums"]["canal"] | null
          descricao: string | null
          fim: string
          id: string
          inicio: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          canal?: Database["public"]["Enums"]["canal"] | null
          descricao?: string | null
          fim: string
          id?: string
          inicio: string
          valor: number
        }
        Update: {
          canal?: Database["public"]["Enums"]["canal"] | null
          descricao?: string | null
          fim?: string
          id?: string
          inicio?: string
          valor?: number
        }
        Relationships: []
      }
      importacoes: {
        Row: {
          canal: Database["public"]["Enums"]["canal"]
          criado_em: string
          criado_por: string | null
          hash_arquivo: string
          id: string
          linhas_ignoradas: number
          linhas_total: number
          mapeamento: Json | null
          nome_arquivo: string
          pedidos_atualizados: number
          pedidos_novos: number
        }
        ComputedFields: never
        Insert: {
          canal: Database["public"]["Enums"]["canal"]
          criado_em?: string
          criado_por?: string | null
          hash_arquivo: string
          id?: string
          linhas_ignoradas?: number
          linhas_total?: number
          mapeamento?: Json | null
          nome_arquivo: string
          pedidos_atualizados?: number
          pedidos_novos?: number
        }
        Update: {
          canal?: Database["public"]["Enums"]["canal"]
          criado_em?: string
          criado_por?: string | null
          hash_arquivo?: string
          id?: string
          linhas_ignoradas?: number
          linhas_total?: number
          mapeamento?: Json | null
          nome_arquivo?: string
          pedidos_atualizados?: number
          pedidos_novos?: number
        }
        Relationships: []
      }
      itens_pedido: {
        Row: {
          anuncio_id_externo: string | null
          chave_externa: string
          chave_item: string
          id: string
          pedido_id: string
          preco_unitario: number
          quantidade: number
          sku_externo: string | null
          titulo: string
          variacao_id: string | null
        }
        ComputedFields: never
        Insert: {
          anuncio_id_externo?: string | null
          chave_externa: string
          chave_item: string
          id?: string
          pedido_id: string
          preco_unitario: number
          quantidade: number
          sku_externo?: string | null
          titulo?: string
          variacao_id?: string | null
        }
        Update: {
          anuncio_id_externo?: string | null
          chave_externa?: string
          chave_item?: string
          id?: string
          pedido_id?: string
          preco_unitario?: number
          quantidade?: number
          sku_externo?: string | null
          titulo?: string
          variacao_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "itens_pedido_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itens_pedido_variacao_id_fkey"
            columns: ["variacao_id"]
            isOneToOne: false
            referencedRelation: "variacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      membros: {
        Row: {
          criado_em: string
          email: string
          nome: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          email: string
          nome: string
        }
        Update: {
          criado_em?: string
          email?: string
          nome?: string
        }
        Relationships: []
      }
      metricas_diarias: {
        Row: {
          anuncio_id_externo: string
          canal: Database["public"]["Enums"]["canal"]
          dia: string
          visitas: number
        }
        ComputedFields: never
        Insert: {
          anuncio_id_externo: string
          canal: Database["public"]["Enums"]["canal"]
          dia: string
          visitas?: number
        }
        Update: {
          anuncio_id_externo?: string
          canal?: Database["public"]["Enums"]["canal"]
          dia?: string
          visitas?: number
        }
        Relationships: []
      }
      pedidos: {
        Row: {
          atualizado_em: string
          atualizado_externo_em: string | null
          canal: Database["public"]["Enums"]["canal"]
          cancelado_em: string | null
          criado_em: string
          data_venda: string
          desconto: number
          devolvido_em: string | null
          envio_id_externo: string | null
          frete_estimado: boolean
          frete_vendedor: number
          id: string
          id_externo: string
          importacao_id: string | null
          pack_id: string | null
          precisa_atualizar: boolean
          receita: number
          status: Database["public"]["Enums"]["status_pedido"]
          taxa_canal: number
          taxa_estimada: boolean
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_externo_em?: string | null
          canal: Database["public"]["Enums"]["canal"]
          cancelado_em?: string | null
          criado_em?: string
          data_venda: string
          desconto?: number
          devolvido_em?: string | null
          envio_id_externo?: string | null
          frete_estimado?: boolean
          frete_vendedor?: number
          id?: string
          id_externo: string
          importacao_id?: string | null
          pack_id?: string | null
          precisa_atualizar?: boolean
          receita?: number
          status: Database["public"]["Enums"]["status_pedido"]
          taxa_canal?: number
          taxa_estimada?: boolean
        }
        Update: {
          atualizado_em?: string
          atualizado_externo_em?: string | null
          canal?: Database["public"]["Enums"]["canal"]
          cancelado_em?: string | null
          criado_em?: string
          data_venda?: string
          desconto?: number
          devolvido_em?: string | null
          envio_id_externo?: string | null
          frete_estimado?: boolean
          frete_vendedor?: number
          id?: string
          id_externo?: string
          importacao_id?: string | null
          pack_id?: string | null
          precisa_atualizar?: boolean
          receita?: number
          status?: Database["public"]["Enums"]["status_pedido"]
          taxa_canal?: number
          taxa_estimada?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "pedidos_importacao_id_fkey"
            columns: ["importacao_id"]
            isOneToOne: false
            referencedRelation: "importacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      pedidos_fornecedor: {
        Row: {
          ativo: boolean
          atualizado_em: string
          criado_em: string
          custo_real: number | null
          fornecedor_id: string
          frete_fornecedor: number | null
          id: string
          id_externo: string | null
          pedido_id: string
          produzido_em: string | null
          status: Database["public"]["Enums"]["status_fornecedor"]
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          custo_real?: number | null
          fornecedor_id: string
          frete_fornecedor?: number | null
          id?: string
          id_externo?: string | null
          pedido_id: string
          produzido_em?: string | null
          status?: Database["public"]["Enums"]["status_fornecedor"]
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          custo_real?: number | null
          fornecedor_id?: string
          frete_fornecedor?: number | null
          id?: string
          id_externo?: string | null
          pedido_id?: string
          produzido_em?: string | null
          status?: Database["public"]["Enums"]["status_fornecedor"]
        }
        Relationships: [
          {
            foreignKeyName: "pedidos_fornecedor_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_fornecedor_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      produtos: {
        Row: {
          ativo: boolean
          atualizado_em: string
          criado_em: string
          descricao: string | null
          estampa: string
          id: string
          peca: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          descricao?: string | null
          estampa: string
          id?: string
          peca: string
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          criado_em?: string
          descricao?: string | null
          estampa?: string
          id?: string
          peca?: string
        }
        Relationships: []
      }
      variacoes: {
        Row: {
          ativo: boolean
          cor: string
          id: string
          produto_id: string
          sku: string
          tamanho: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          cor: string
          id?: string
          produto_id: string
          sku: string
          tamanho: string
        }
        Update: {
          ativo?: boolean
          cor?: string
          id?: string
          produto_id?: string
          sku?: string
          tamanho?: string
        }
        Relationships: [
          {
            foreignKeyName: "variacoes_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
        ]
      }
      vinculos_sku: {
        Row: {
          canal: Database["public"]["Enums"]["canal"]
          chave_externa: string
          criado_em: string
          variacao_id: string
        }
        ComputedFields: never
        Insert: {
          canal: Database["public"]["Enums"]["canal"]
          chave_externa: string
          criado_em?: string
          variacao_id: string
        }
        Update: {
          canal?: Database["public"]["Enums"]["canal"]
          chave_externa?: string
          criado_em?: string
          variacao_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vinculos_sku_variacao_id_fkey"
            columns: ["variacao_id"]
            isOneToOne: false
            referencedRelation: "variacoes"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      custo_vigente: {
        Row: {
          custo: number | null
          fornecedor_id: string | null
          variacao_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "custos_fornecedor_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custos_fornecedor_variacao_id_fkey"
            columns: ["variacao_id"]
            isOneToOne: false
            referencedRelation: "variacoes"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      gravar_pedido: {
        Args: { p: Json }
        Returns: {
          ignorado: boolean
          novo: boolean
          pedido_id: string
        }[]
      }
      is_membro: { Args: Record<PropertyKey, never>; Returns: boolean }
      liberar_trava: {
        Args: { p_conta: string; p_tipo: string }
        Returns: undefined
      }
      reservar_trava: {
        Args: { p_conta: string; p_segundos: number; p_tipo: string }
        Returns: boolean
      }
      vincular_item: {
        Args: {
          p_canal: Database["public"]["Enums"]["canal"]
          p_chave: string
          p_variacao: string
        }
        Returns: number
      }
    }
    Enums: {
      canal: "mercado_livre" | "shopee" | "loja"
      modo_producao: "nativo_fornecedor" | "painel"
      status_fornecedor:
        | "aguardando"
        | "produzindo"
        | "enviado"
        | "entregue"
        | "cancelado"
      status_pedido:
        | "pendente"
        | "pago"
        | "enviado"
        | "entregue"
        | "cancelado"
        | "devolvido"
        | "em_reclamacao"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      canal: ["mercado_livre", "shopee", "loja"],
      modo_producao: ["nativo_fornecedor", "painel"],
      status_fornecedor: [
        "aguardando",
        "produzindo",
        "enviado",
        "entregue",
        "cancelado",
      ],
      status_pedido: [
        "pendente",
        "pago",
        "enviado",
        "entregue",
        "cancelado",
        "devolvido",
        "em_reclamacao",
      ],
    },
  },
} as const
