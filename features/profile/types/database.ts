import { ProfileInput } from '../schemas/profile.schema';

export type UserImage = {
	id: string;
	url: string;
};

export type BlockedUser = {
	id: string;
	_id: string;
	firstName: string;
	lastName: string;
	username: string;
	avatar: UserImage;
};

export type UserProfile = ProfileInput & {
	_id?: string;
	id: string;
	name?: string;
	age?: number;
	avatar: UserImage | null;
	covers: UserImage[] | null;
	visitCount: number;
	verified: null | Date;
	
	blockedUsers: BlockedUser[];
};
