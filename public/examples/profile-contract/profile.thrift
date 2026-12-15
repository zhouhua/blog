namespace go profile
struct UpdateUserRequest {
  1: required string id (api.path="id")
  2: required string nickname (api.body="nickname")
  3: optional string avatar (api.body="avatar")
}
service UserService {
  void updateUser(1: UpdateUserRequest request) (
    api.put="/user/:id"
  )
}
