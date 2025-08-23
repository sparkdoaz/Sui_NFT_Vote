import { NFT_MARKET_PLACE_ID, PACKAGE_ADDRESS } from "@/lib/const";
import type { Listing, NFT } from "@/types/nft";
import type { SuiClient } from "@mysten/sui/client";
import { useQuery } from "@tanstack/react-query";

export const useGetMarketPlaceNFT = (suiClient: SuiClient) => {
  return useQuery({
    queryKey: ["marketPlaceNFT"],
    queryFn: async () => {
      const dfKeys = await suiClient.getDynamicFields({
        parentId: NFT_MARKET_PLACE_ID,
      });

      const objectIds = dfKeys.data.map((d) => d.objectId);

      const nftResponse = await suiClient.multiGetObjects({
        ids: objectIds,
        options: { showContent: true },
      });

      const listing: Listing[] = [];

      nftResponse.forEach((res, idx) => {
        const content = res?.data?.content;
        if (content && content.dataType === "moveObject") {
          const type = dfKeys.data[idx].type;
          // dof
          if (type === "DynamicObject") {
            const fields = content.fields as any;
            const itemFields = fields.item.fields;

            listing.push({
              price: fields.price,
              owner: fields.owner,
              id: itemFields.id.id,
              creator: itemFields.creator,
              name: itemFields.name,
              img_url: itemFields.img_url,
            });
          } else {
            const fields = (content.fields as any).value.fields;
            const itemFields = fields.item.fields;

            listing.push({
              price: fields.price,
              owner: fields.owner,
              id: itemFields.id.id,
              creator: itemFields.creator,
              name: itemFields.name,
              img_url: itemFields.img_url,
            });
          }
        }
      });

      return listing;
    },
  });
};

export const useGetOwnedRookie = (suiClient: SuiClient, address?: string) => {
  return useQuery({
    queryKey: ["rookie", address],
    queryFn: async () => {
      const res = await suiClient.getOwnedObjects({
        owner: address!,
        filter: {
          StructType: `${PACKAGE_ADDRESS}::lesson_one::Rookie`,
        },
        options: {
          showContent: true,
        },
      });

      const nft: NFT[] = [];
      res.data.forEach((d) => {
        const content = d?.data?.content;
        if (content && content.dataType === "moveObject") {
          const fields = content.fields as any;

          nft.push({
            id: fields.id.id,
            creator: fields.creator,
            name: fields.name,
            img_url: fields.img_url,
          });
        }
      });

      return nft;
    },
    enabled: !!address,
  });
};
