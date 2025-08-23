export interface NFT {
  id: string;
  name: string;
  description: string;
  image: string;
  owner: string;
  price?: number;
  isListed: boolean;
  createdAt: Date;
}

export interface User {
  id: string;
  address: string;
  name: string;
}
