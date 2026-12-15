export const BOOKS_SEARCH_INDEX_NAME =
    process.env.ATLAS_SEARCH_INDEX || "books_search";

export const BOOKS_SEARCH_INDEX_DEFINITION = {
    name: BOOKS_SEARCH_INDEX_NAME,
    type: "search",
    definition: {
        mappings: {
            dynamic: false,
            fields: {
                title: [
                    {
                        type: "string",
                        analyzer: "lucene.standard"
                    },
                    {
                        type: "autocomplete",
                        tokenization: "edgeGram",
                        minGrams: 2,
                        maxGrams: 15,
                        foldDiacritics: true
                    }
                ],
                author: [
                    {
                        type: "string",
                        analyzer: "lucene.standard"
                    },
                    {
                        type: "autocomplete",
                        tokenization: "edgeGram",
                        minGrams: 2,
                        maxGrams: 15,
                        foldDiacritics: true
                    }
                ],
                description: {
                    type: "string",
                    analyzer: "lucene.standard"
                }
            }
        }
    }
};
