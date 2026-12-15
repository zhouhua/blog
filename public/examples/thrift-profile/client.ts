// Generated from profile.thrift. Do not edit.
export interface UpdateUserRequest {
  id: string;
  nickname: string;
  avatar?: string;
}
export interface UpdateUserResponse {
  nickname: string;
  avatar?: string;
}

export function updateUser(input: UpdateUserRequest) {
  return {
    method: "PUT",
    path: "/user/" + encodeURIComponent(input.id),
    body: {
      "nickname": input.nickname,
      "avatar": input.avatar,
    },
  };
}
