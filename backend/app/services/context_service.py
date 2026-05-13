import logging
from typing import List, Optional
from google import genai
from app.config import settings
from app.db.supabase_client import supabase

logger = logging.getLogger(__name__)

class ContextService:
    def __init__(self):
        self.client = genai.Client(api_key=settings.gemini_api_key)
        self.embedding_model = "gemini-embedding-2"

    async def get_embedding(self, text: str) -> List[float]:
        """Convert text into a 768-dimension vector."""
        try:
            result = self.client.models.embed_content(
                model=self.embedding_model,
                contents=text,
                config={
                    "task_type": "retrieval_document",
                    "output_dimensionality": 768
                }
            )
            return result.embeddings[0].values
        except Exception as e:
            logger.error(f"Failed to generate embedding: {e}")
            return []

    async def add_knowledge(self, content: str, metadata: dict = None):
        """Add a piece of knowledge (e.g., a brand guideline) to the database."""
        embedding = await self.get_embedding(content)
        if not embedding:
            return False
        
        try:
            # Use provided IDs from metadata or default to a dummy UUID to satisfy NOT NULL constraints
            source_id = metadata.get("source_id") if metadata else None
            market_id = metadata.get("market_id") if metadata else None
            
            if not source_id:
                source_id = "00000000-0000-0000-0000-000000000000"
            if not market_id:
                market_id = "00000000-0000-0000-0000-000000000000"

            supabase.table("content_chunks").insert({
                "chunk_text": content,
                "source_id": source_id,
                "market_id": market_id,
                "metadata": metadata or {},
                "embedding": embedding
            }).execute()
            return True
        except Exception as e:
            logger.error(f"Failed to save knowledge to Supabase: {e}")
            return False

    async def get_relevant_context(self, query: str, limit: int = 5) -> str:
        """Search for the most relevant pieces of knowledge for a given query."""
        if not query or len(query.strip()) < 5:
            return ""

        embedding = await self.get_embedding(query)
        if not embedding:
            return ""

        try:
            # We use an RPC call because standard REST doesn't support vector similarity search directly
            result = supabase.rpc("match_content_chunks", {
                "query_embedding": embedding,
                "match_count": limit,
                "market_id_filter": None,
                "source_id_filter": None
            }).execute()

            if not result.data:
                logger.info(f"No relevant context found for: {query[:50]}...")
                return ""

            # Combine the results into a single string for the AI context window
            # Use distinct content pieces
            seen_content = set()
            context_pieces = []
            for item in result.data:
                content = item.get("chunk_text", "").strip()
                if content and content not in seen_content:
                    context_pieces.append(content)
                    seen_content.add(content)

            combined_context = "\n---\n".join(context_pieces)
            logger.info(f"Retrieved {len(context_pieces)} relevant context pieces.")
            return combined_context

        except Exception as e:
            logger.error(f"Failed to retrieve context: {e}")
            return ""

context_service = ContextService()
